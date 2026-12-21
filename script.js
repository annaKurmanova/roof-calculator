(function () {
    'use strict';

    // ---------- Справочник материалов ----------
    // Цены — ориентировочные (руб.), редактируются в одном месте.
    const MATERIALS = {
        metalTile: {
            name: 'Металлочерепица',
            pricePerM2: 550,
            minAngle: 14,
            type: 'sheet',
            sparesFactor: 1.05
        },
        profSheet: {
            name: 'Профнастил',
            pricePerM2: 450,
            minAngle: 12,
            type: 'sheet',
            sparesFactor: 1.05
        },
        flexTile: {
            name: 'Гибкая черепица',
            pricePerM2: 750,
            minAngle: 11,
            type: 'pack',
            sparesFactor: 1.05
        },
        ondulin: {
            name: 'Ондулин',
            pricePerM2: 400,
            minAngle: 15,
            type: 'sheet',
            sparesFactor: 1.07
        },
        slate: {
            name: 'Шифер',
            pricePerM2: 350,
            minAngle: 22,
            type: 'sheet',
            sparesFactor: 1.07
        },
        seam: {
            name: 'Фальцевая кровля',
            pricePerM2: 900,
            minAngle: 7,
            type: 'sheet',
            sparesFactor: 1.05
        }
    };

    // Цены на доборы (руб. за пог. м)
    const TRIM_PRICES = {
        ridge: 350,
        eave: 250,
        gable: 250
    };

    // ---------- DOM ----------
    const form = document.getElementById('roofForm');
    const results = document.getElementById('results');
    const formError = document.getElementById('formError');
    const warningsBox = document.getElementById('warnings');
    const leadSection = document.getElementById('leadSection');
    const leadForm = document.getElementById('leadForm');
    const leadSuccess = document.getElementById('leadSuccess');

    // ---------- UI-переключатели ----------
    const materialSelect = document.getElementById('material');
    const sheetFields = document.getElementById('sheetFields');
    const sheetLengthField = document.getElementById('sheetLengthField');
    const packField = document.getElementById('packField');
    const roofTypeSelect = document.getElementById('roofType');
    const asymFields = document.getElementById('asymFields');

    function updateMaterialFields() {
        const mat = MATERIALS[materialSelect.value];
        const isPack = mat.type === 'pack';
        sheetFields.hidden = isPack;
        sheetLengthField.hidden = isPack;
        packField.hidden = !isPack;
    }

    function updateRoofTypeFields() {
        asymFields.hidden = roofTypeSelect.value !== 'asymmetrical';
    }

    materialSelect.addEventListener('change', updateMaterialFields);
    roofTypeSelect.addEventListener('change', updateRoofTypeFields);
    updateMaterialFields();
    updateRoofTypeFields();

    // ---------- Утилиты ----------
    const num = (id) => parseFloat(document.getElementById(id).value) || 0;
    const fmt = (v, digits = 1) => Number(v).toFixed(digits).replace('.', ',');
    const fmtMoney = (v) => Math.round(v).toLocaleString('ru-RU') + ' ₽';

    function showError(msg) {
        formError.textContent = msg;
        formError.hidden = false;
    }
    function clearError() {
        formError.hidden = true;
        formError.textContent = '';
    }

    // ---------- Валидация ----------
    function validate() {
        const width = num('width');
        const length = num('length');
        const height = num('height');

        if (width <= 0) return 'Ширина дома должна быть больше 0.';
        if (length <= 0) return 'Длина дома должна быть больше 0.';
        if (height <= 0) return 'Высота конька должна быть больше 0.';
        if (height >= width / 2 && width / 2 > 0) {
            // Угол >= 45° — не блокируем, но предупредим (см. warnings)
        }
        return null;
    }

    // ---------- Основной расчёт ----------
    function calculate() {
        const width = num('width');
        const length = num('length');
        const height = num('height');
        const eave = num('eaveOverhang');
        const gable = num('gableOverhang');
        const roofType = roofTypeSelect.value;
        const angleInput = num('angle');
        const materialKey = materialSelect.value;
        const material = MATERIALS[materialKey];
        const pipes = num('pipes');
        const rafterStep = num('rafterStep');

        const warnings = [];

        // Угол наклона
        let angleRad, angleDeg;
        if (angleInput > 0) {
            angleDeg = angleInput;
            angleRad = angleDeg * Math.PI / 180;
        } else {
            angleRad = Math.atan(height / (width / 2));
            angleDeg = angleRad * 180 / Math.PI;
        }
        const anglePercent = Math.tan(angleRad) * 100;

        // Длина стропила и ската
        const rafterLength = (width / 2) / Math.cos(angleRad);
        const slopeLength = rafterLength + eave;

        // Площадь
        const roofLength = length + 2 * gable;
        const slopeArea = slopeLength * roofLength;
        let totalArea = slopeArea * 2;

        // Асимметричная крыша — упрощённо: второй скат по height2
        if (roofType === 'asymmetrical') {
            const height2 = num('height2');
            if (height2 > 0) {
                const angle2Rad = Math.atan(height2 / (width / 2));
                const rafter2 = (width / 2) / Math.cos(angle2Rad);
                const slope2 = rafter2 + eave;
                const slopeArea2 = slope2 * roofLength;
                totalArea = slopeArea + slopeArea2;
            }
        }

        // Количество материала
        let materialQtyText = '';
        let materialQty = 0;
        if (material.type === 'sheet') {
            const effW = num('effectiveWidth');
            const effL = num('effectiveLength');
            if (effW <= 0 || effL <= 0) {
                return { error: 'Укажите эффективную ширину и длину листа.' };
            }
            const sheetsPerSlope = Math.ceil(slopeLength / effL) *
                Math.ceil(roofLength / effW);
            materialQty = sheetsPerSlope * 2;
            if (roofType === 'asymmetrical') {
                // приблизительно: те же листы на второй скат
                materialQty = sheetsPerSlope * 2;
            }
            materialQtyText = materialQty + ' шт.';
        } else {
            const packArea = num('packArea');
            if (packArea <= 0) return { error: 'Укажите площадь упаковки.' };
            materialQty = Math.ceil((totalArea / packArea) * material.sparesFactor);
            materialQtyText = materialQty + ' уп.';
        }

        // Доборы
        const ridgeLength = length + 2 * gable;
        const eaveLength = 2 * roofLength;
        const gableLength = 4 * slopeLength;

        // Стоимость
        const materialCost = totalArea * material.pricePerM2;
        const ridgeCost = ridgeLength * TRIM_PRICES.ridge;
        const eaveCost = eaveLength * TRIM_PRICES.eave;
        const gableCost = gableLength * TRIM_PRICES.gable;
        const pipesCost = pipes * 1500;
        const baseCost = materialCost + ridgeCost + eaveCost + gableCost + pipesCost;
        const costMin = baseCost * 0.9;
        const costMax = baseCost * 1.15;

        // Предупреждения
        if (angleDeg < material.minAngle) {
            warnings.push(
                `Для материала «${material.name}» минимальный угол — ${material.minAngle}°. ` +
                `При текущем угле возможны протечки.`
            );
        }
        if (angleDeg > 60) {
            warnings.push('Угол больше 60° — возрастает ветровая нагрузка.');
        }
        if (height >= width / 2) {
            warnings.push('Угол наклона ≥ 45° — высокая парусность, проверьте несущую способность.');
        }
        if (totalArea > 200) {
            warnings.push('Площадь больше 200 м² — рекомендуем выезд замерщика.');
        }

        return {
            angleDeg,
            anglePercent,
            rafterLength,
            slopeArea,
            totalArea,
            materialQtyText,
            ridgeLength,
            eaveLength,
            gableLength,
            costMin,
            costMax,
            costBreakdown: [
                ['Кровельный материал', materialCost],
                ['Коньковая планка', ridgeCost],
                ['Карнизные планки', eaveCost],
                ['Торцевые планки', gableCost],
                ['Примыкания (трубы)', pipesCost]
            ],
            warnings
        };
    }

    // ---------- Отрисовка ----------
    function render(data) {
        document.getElementById('resAngle').textContent = fmt(data.angleDeg) + '°';
        document.getElementById('resAnglePercent').textContent =
            '≈ ' + fmt(data.anglePercent, 0) + ' %';
        document.getElementById('resRafter').textContent = fmt(data.rafterLength, 2) + ' м';
        document.getElementById('resSlopeArea').textContent = fmt(data.slopeArea) + ' м²';
        document.getElementById('resTotalArea').textContent = fmt(data.totalArea) + ' м²';
        document.getElementById('resMaterialQty').textContent = data.materialQtyText;
        document.getElementById('resRidge').textContent = fmt(data.ridgeLength) + ' м';
        document.getElementById('resEave').textContent = fmt(data.eaveLength) + ' м';
        document.getElementById('resGable').textContent = fmt(data.gableLength) + ' м';

        document.getElementById('resCostRange').textContent =
            fmtMoney(data.costMin) + ' — ' + fmtMoney(data.costMax);

        const breakdown = document.getElementById('resCostBreakdown');
        breakdown.innerHTML = '';
        data.costBreakdown.forEach(([label, value]) => {
            const li = document.createElement('li');
            li.innerHTML = `<span>${label}</span><span>${fmtMoney(value)}</span>`;
            breakdown.appendChild(li);
        });

        if (data.warnings.length) {
            warningsBox.innerHTML = '<ul>' +
                data.warnings.map(w => `<li>${w}</li>`).join('') + '</ul>';
            warningsBox.hidden = false;
        } else {
            warningsBox.hidden = true;
        }

        results.hidden = false;
        results.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }

    // ---------- Обработчики ----------
    form.addEventListener('submit', (e) => {
        e.preventDefault();
        clearError();

        const err = validate();
        if (err) { showError(err); return; }

        const data = calculate();
        if (data.error) { showError(data.error); return; }

        render(data);

        // аналитика (заглушка)
        track('calculation_completed', {
            angle: data.angleDeg,
            area: data.totalArea,
            material: materialSelect.value
        });
    });

    document.getElementById('resetBtn').addEventListener('click', () => {
        form.reset();
        results.hidden = true;
        leadSection.hidden = true;
        leadSuccess.hidden = true;
        clearError();
        updateMaterialFields();
        updateRoofTypeFields();
    });

    // ---------- CTA и лид ----------
    document.getElementById('ctaBtn').addEventListener('click', () => {
        leadSection.hidden = false;
        leadSection.scrollIntoView({ behavior: 'smooth', block: 'start' });
        track('cta_clicked');
    });

    leadForm.addEventListener('submit', (e) => {
        e.preventDefault();
        const name = document.getElementById('leadName').value.trim();
        const phone = document.getElementById('leadPhone').value.trim();
        const city = document.getElementById('leadCity').value.trim();

        if (!name || !phone || !city) {
            alert('Пожалуйста, заполните все поля.');
            return;
        }

        // Здесь — отправка на сервер / в Telegram / CRM
        const payload = {
            name, phone, city,
            params: {
                width: num('width'),
                length: num('length'),
                height: num('height'),
                material: materialSelect.value,
                area: document.getElementById('resTotalArea').textContent,
                angle: document.getElementById('resAngle').textContent
            }
        };
        console.log('LEAD:', payload);

        leadForm.hidden = true;
        leadSuccess.hidden = false;
        track('lead_submitted');
    });

    // ---------- Аналитика (заглушка) ----------
    function track(event, params) {
        console.log('[track]', event, params || {});
        // window.ym && window.ym(XXXXXX, 'reachGoal', event, params);
        // window.gtag && window.gtag('event', event, params);
    }

    track('calculator_started');
})();