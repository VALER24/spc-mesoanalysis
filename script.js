document.addEventListener('DOMContentLoaded', async () => {
  const productSelect = document.getElementById('product');
  const sectorSelect = document.getElementById('sector');
  const loadBtn = document.getElementById('loadBtn');
  const resetTimeBtn = document.getElementById('resetTimeBtn');
  const timeSlider = document.getElementById('time-slider');
  const timeLabel = document.getElementById('time-label');
  const mesoImage = document.getElementById('meso-image');
  const errorMsg = document.getElementById('error-msg');

  const sectors = {
    s11: 'Northwest',
    s12: 'Southeast',
    s13: 'Midwest',
    s14: 'Plains',
    s15: 'South-Central',
    s16: 'Northeast',
    s17: 'Central-East',
    s18: 'Southeast',
    s19: 'CONUS',
    s20: 'East Midwest',
    s21: 'Northeast Midwest',
    s22: 'West'
  };

  const allowedPastHours = [1, 2, 3, 4, 5, 6, 8, 24];
  const allowedForecastHours = [1, 2, 3, 4, 5, 6];

  for (const code in sectors) {
    const opt = document.createElement('option');
    opt.value = code;
    opt.textContent = sectors[code];
    sectorSelect.appendChild(opt);
  }

  let productsRaw = {};
  try {
    const res = await fetch('products.json');
    productsRaw = await res.json();
  } catch (e) {
    console.error('Failed to fetch products.json', e);
    productsRaw = { Default: { sbcp: { title: 'CAPE - Surface Based' } } };
  }

  let isGrouped = false;
  for (const v of Object.values(productsRaw)) {
    if (!(v && typeof v === 'object' && 'title' in v)) {
      isGrouped = true;
      break;
    }
  }

  if (isGrouped) {
    for (const [groupName, items] of Object.entries(productsRaw)) {
      const og = document.createElement('optgroup');
      og.label = groupName;
      for (const [code, data] of Object.entries(items)) {
        const opt = document.createElement('option');
        opt.value = code;
        opt.textContent = (data && data.title) ? data.title : String(data);
        og.appendChild(opt);
      }
      productSelect.appendChild(og);
    }
  } else {
    for (const [code, data] of Object.entries(productsRaw)) {
      const opt = document.createElement('option');
      opt.value = code;
      opt.textContent = (data && data.title) ? data.title : String(data);
      productSelect.appendChild(opt);
    }
  }

  let currentUTCDate = null;
  async function fetchCurrentSPCTime() {
    try {
      const res = await fetch('https://www.spc.noaa.gov/exper/mesoanalysis/s22/sfctime.txt');
      const text = await res.text();
      const match = text.match(/(\d{2})\/(\d{2})\/(\d{2})\s+(\d{2})\s+UTC/);
      if (match) {
        const [_, MM, DD, YY, HH] = match;
        currentUTCDate = new Date(Date.UTC(2000 + Number(YY), Number(MM)-1, Number(DD), Number(HH)));
      }
    } catch (e) {
      console.error('Failed to fetch sfctime.txt', e);
    }
  }

  function clampSliderValue(val) {
    val = Number(val);
    if (val < 0) {
      const abs = Math.abs(val);
      if (!allowedPastHours.includes(abs)) {
        const closest = allowedPastHours.reduce((p,c) => Math.abs(c-abs) < Math.abs(p-abs) ? c : p);
        return -closest;
      }
      return val;
    } else if (val > 0) {
      if (!allowedForecastHours.includes(val)) {
        const closest = allowedForecastHours.reduce((p,c) => Math.abs(c-val) < Math.abs(p-val) ? c : p);
        return closest;
      }
      return val;
    }
    return 0;
  }

  function updateTimeLabel(value) {
    value = clampSliderValue(Number(value));
    if (value === 0) timeLabel.textContent = 'Now (Observed)';
    else if (value < 0) timeLabel.textContent = `${-value} hour(s) ago`;
    else timeLabel.textContent = `Forecast +${value} hour(s)`;
  }

  function computePastTimeString(hoursAgo) {
    if (!currentUTCDate) return null;
    const copy = new Date(currentUTCDate);
    copy.setUTCHours(copy.getUTCHours() - hoursAgo);
    const YY = String(copy.getUTCFullYear() - 2000).padStart(2,'0');
    const MM = String(copy.getUTCMonth()+1).padStart(2,'0');
    const DD = String(copy.getUTCDate()).padStart(2,'0');
    const HH = String(copy.getUTCHours()).padStart(2,'0');
    return `${YY}${MM}${DD}${HH}`;
  }

  function buildImageURL(product, sector, sliderVal) {
    const sectorNum = sector.substring(1);
    if (sliderVal > 0) {
      const fcHour = sliderVal.toString().padStart(2, '0');
      return `https://www.spc.noaa.gov/exper/mesoanalysis/fcst/s${sectorNum}/${product}_${fcHour}.gif`;
    } else if (sliderVal < 0) {
      const pastStr = computePastTimeString(Math.abs(sliderVal));
      return `https://www.spc.noaa.gov/exper/mesoanalysis/s${sectorNum}/${product}/${product}_${pastStr}.gif`;
    }
    return `https://www.spc.noaa.gov/exper/mesoanalysis/s${sectorNum}/${product}/${product}.gif`;
  }

  async function loadImage() {
    errorMsg.textContent = '';
    const product = productSelect.value;
    const sector = sectorSelect.value;
    const sliderVal = clampSliderValue(Number(timeSlider.value));
    if (!product || !sector) {
      errorMsg.textContent = 'Please select both product and sector.';
      return;
    }
    const imgUrl = buildImageURL(product, sector, sliderVal);
    mesoImage.src = imgUrl + `?t=${Date.now()}`;
    mesoImage.alt = `${product} ${sectors[sector]} ${timeLabel.textContent}`;
  }

  timeSlider.addEventListener('input', () => {
    const clamped = clampSliderValue(Number(timeSlider.value));
    if (clamped !== Number(timeSlider.value)) timeSlider.value = clamped;
    updateTimeLabel(timeSlider.value);
  });

  loadBtn.addEventListener('click', loadImage);
  resetTimeBtn.addEventListener('click', () => {
    timeSlider.value = 0;
    updateTimeLabel(0);
    loadImage();
  });

  await fetchCurrentSPCTime();
  sectorSelect.value = 's13';
  productSelect.selectedIndex = 0;
  timeSlider.value = 0;
  updateTimeLabel(0);
  loadImage();
});
