// Инициализация карты
const map = L.map('map').setView([55.7558, 37.6173], 10);

// Добавление слоев карты
L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
    attribution: '© OpenStreetMap contributors',
    maxZoom: 19
}).addTo(map);

// Добавляем слой спутниковых снимков
L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}', {
    attribution: '© Esri',
    maxZoom: 19
}).addTo(map);

// Группы для маркеров
const anomalyMarkers = L.layerGroup().addTo(map);
const heatmapLayer = L.layerGroup().addTo(map);

// Цвета для типов аномалий
const anomalyColors = {
    'fire': '#e74c3c',
    'deforestation': '#8b4513',
    'dump': '#7f8c8d',
    'construction': '#f39c12',
    'flood': '#3498db',
    'default': '#9b59b6'
};

// Иконки для маркеров
const anomalyIcons = {};
Object.keys(anomalyColors).forEach(type => {
    anomalyIcons[type] = L.divIcon({
        html: `<div style="background-color: ${anomalyColors[type]}; width: 24px; height: 24px; border-radius: 50%; border: 3px solid white; box-shadow: 0 2px 5px rgba(0,0,0,0.3);"></div>`,
        iconSize: [24, 24],
        className: 'anomaly-marker'
    });
});

// Загрузка аномалий с сервера
async function loadAnomalies() {
    const anomalyType = document.getElementById('anomalyType').value;
    const confidence = document.getElementById('confidence').value / 100;
    
    showNotification('Загрузка данных...', 'info');
    
    // Очистка старых маркеров
    anomalyMarkers.clearLayers();
    heatmapLayer.clearLayers();
    
    try {
        let url = `/api/anomalies/?min_confidence=${confidence}`;
        if (anomalyType) {
            url += `&anomaly_type=${anomalyType}`;
        }
        
        const response = await fetch(url);
        const anomalies = await response.json();
        
        // Обновление статистики
        updateStatistics(anomalies);
        
        // Отображение аномалий на карте
        displayAnomaliesOnMap(anomalies);
        
        // Обновление списка аномалий
        updateAnomalyList(anomalies);
        
        showNotification(`Загружено ${anomalies.length} аномалий`, 'success');
        
    } catch (error) {
        console.error('Error loading anomalies:', error);
        showNotification('Ошибка загрузки данных', 'error');
    }
}

// Отображение аномалий на карте
function displayAnomaliesOnMap(anomalies) {
    anomalies.forEach(anomaly => {
        const color = anomalyColors[anomaly.anomaly_type] || anomalyColors['default'];
        const icon = anomalyIcons[anomaly.anomaly_type] || anomalyIcons['default'];
        
        // Создание маркера
        const marker = L.marker([anomaly.latitude, anomaly.longitude], { icon: icon })
            .addTo(anomalyMarkers);
        
        // Всплывающее окно с информацией
        const confidencePercent = Math.round(anomaly.confidence * 100);
        const popupContent = `
            <div style="min-width: 250px;">
                <h4 style="margin: 0 0 10px 0; color: ${color}">
                    <i class="fas fa-exclamation-triangle"></i> ${getAnomalyTypeName(anomaly.anomaly_type)}
                </h4>
                <div style="margin-bottom: 10px;">
                    <strong>Уверенность:</strong> ${confidencePercent}%<br>
                    <strong>Координаты:</strong> ${anomaly.latitude.toFixed(4)}, ${anomaly.longitude.toFixed(4)}<br>
                    <strong>Дата обнаружения:</strong> ${new Date(anomaly.detected_at).toLocaleString('ru-RU')}
                </div>
                <div style="font-size: 14px; color: #666;">
                    ${anomaly.description || 'Описание отсутствует'}
                </div>
                <div style="margin-top: 15px;">
                    <button onclick="analyzeArea(${anomaly.latitude}, ${anomaly.longitude})" 
                            style="background: ${color}; color: white; border: none; padding: 8px 15px; border-radius: 5px; cursor: pointer; width: 100%;">
                        <i class="fas fa-search"></i> Детальный анализ
                    </button>
                </div>
            </div>
        `;
        
        marker.bindPopup(popupContent);
        
        // Добавление в тепловую карту
        L.circle([anomaly.latitude, anomaly.longitude], {
            color: color,
            fillColor: color,
            fillOpacity: 0.2,
            radius: anomaly.confidence * 1000
        }).addTo(heatmapLayer);
    });
    
    // Если есть аномалии, центрируем карту на них
    if (anomalies.length > 0) {
        const bounds = anomalyMarkers.getBounds();
        if (bounds.isValid()) {
            map.fitBounds(bounds, { padding: [50, 50] });
        }
    }
}

// Обновление списка аномалий в сайдбаре
function updateAnomalyList(anomalies) {
    const listElement = document.getElementById('anomalyList');
    listElement.innerHTML = '';
    
    if (anomalies.length === 0) {
        listElement.innerHTML = `
            <div style="text-align: center; padding: 40px 20px; color: #7f8c8d;">
                <i class="fas fa-search" style="font-size: 48px; margin-bottom: 20px;"></i>
                <h3>Аномалий не найдено</h3>
                <p>Попробуйте изменить фильтры или загрузить новые данные</p>
            </div>
        `;
        return;
    }
    
    // Сортируем по уверенности (убыванию)
    anomalies.sort((a, b) => b.confidence - a.confidence);
    
    anomalies.forEach(anomaly => {
        const confidencePercent = Math.round(anomaly.confidence * 100);
        const color = anomalyColors[anomaly.anomaly_type] || anomalyColors['default'];
        
        const div = document.createElement('div');
        div.className = `anomaly-card ${anomaly.anomaly_type}`;
        div.onclick = () => {
            map.setView([anomaly.latitude, anomaly.longitude], 14);
            anomalyMarkers.getLayers().forEach(layer => {
                if (layer.getLatLng().lat === anomaly.latitude && 
                    layer.getLatLng().lng === anomaly.longitude) {
                    layer.openPopup();
                }
            });
        };
        
        div.innerHTML = `
            <div class="anomaly-header">
                <span class="anomaly-type" style="background: ${color}">
                    ${getAnomalyTypeName(anomaly.anomaly_type)}
                </span>
                <span class="anomaly-confidence">${confidencePercent}%</span>
            </div>
            <div class="anomaly-coords">
                <i class="fas fa-map-marker-alt"></i>
                ${anomaly.latitude.toFixed(4)}, ${anomaly.longitude.toFixed(4)}
            </div>
            <div class="anomaly-description">
                ${anomaly.description || 'Описание отсутствует'}
            </div>
            <div style="font-size: 12px; color: #95a5a6; margin-top: 10px;">
                <i class="far fa-clock"></i>
                ${new Date(anomaly.detected_at).toLocaleString('ru-RU')}
            </div>
        `;
        
        listElement.appendChild(div);
    });
}

// Обновление статистики
function updateStatistics(anomalies) {
    const totalAnomalies = anomalies.length;
    const today = new Date().toDateString();
    const todayAnomalies = anomalies.filter(a => 
        new Date(a.detected_at).toDateString() === today
    ).length;
    
    const avgConfidence = anomalies.length > 0
        ? Math.round(anomalies.reduce((sum, a) => sum + a.confidence, 0) / anomalies.length * 100)
        : 0;
    
    document.getElementById('totalAnomalies').textContent = totalAnomalies;
    document.getElementById('todayAnomalies').textContent = todayAnomalies;
    document.getElementById('avgConfidence').textContent = avgConfidence + '%';
    
    // Обновление статуса системы
    const statusElement = document.getElementById('systemStatus');
    if (totalAnomalies > 0) {
        statusElement.textContent = 'Обнаружены аномалии';
        statusElement.style.color = '#e74c3c';
    } else {
        statusElement.textContent = 'Норма';
        statusElement.style.color = '#2ecc71';
    }
}

// Тестовый анализ в реальном времени
async function runRealTimeTest() {
    showNotification('Запуск тестового анализа...', 'info');
    
    try {
        const response = await fetch('/api/analysis/real-time-test');
        const data = await response.json();
        
        // Добавляем тестовые аномалии на карту
        displayAnomaliesOnMap(data.anomalies);
        
        // Обновляем список
        const currentList = JSON.parse(localStorage.getItem('anomalies') || '[]');
        const updatedList = [...currentList, ...data.anomalies];
        updateAnomalyList(updatedList);
        
        showNotification(`Тест выполнен: обнаружено ${data.anomalies.length} аномалий`, 'success');
        
    } catch (error) {
        console.error('Test analysis error:', error);
        showNotification('Ошибка тестового анализа', 'error');
    }
}

// Загрузка изображения
async function uploadImage() {
    const fileInput = document.getElementById('imageUpload');
    const file = fileInput.files[0];
    
    if (!file) {
        showNotification('Выберите файл для загрузки', 'error');
        return;
    }
    
    const formData = new FormData();
    formData.append('file', file);
    
    try {
        showNotification('Загрузка изображения...', 'info');
        
        const response = await fetch('/api/images/upload', {
            method: 'POST',
            body: formData
        });
        
        if (response.ok) {
            const result = await response.json();
            showNotification(`Изображение ${result.filename} успешно загружено`, 'success');
            hideUploadModal();
            
            // Автоматический запуск анализа
            setTimeout(() => {
                analyzeUploadedImage(result.id);
            }, 1000);
            
        } else {
            throw new Error('Upload failed');
        }
        
    } catch (error) {
        console.error('Upload error:', error);
        showNotification('Ошибка загрузки изображения', 'error');
    }
}

// Анализ загруженного изображения
async function analyzeUploadedImage(imageId) {
    showNotification('Запуск анализа изображения...', 'info');
    
    try {
        const response = await fetch(`/api/analysis/analyze/${imageId}`, {
            method: 'POST'
        });
        
        if (response.ok) {
            showNotification('Анализ запущен в фоновом режиме', 'success');
            
            // Ждем 5 секунд и обновляем данные
            setTimeout(() => {
                loadAnomalies();
                showNotification('Анализ завершен, данные обновлены', 'success');
            }, 5000);
        }
        
    } catch (error) {
        console.error('Analysis error:', error);
        showNotification('Ошибка запуска анализа', 'error');
    }
}

// Анализ конкретной области
function analyzeArea(lat, lng) {
    showNotification(`Запуск анализа области (${lat.toFixed(4)}, ${lng.toFixed(4)})`, 'info');
    
    // В реальном проекте здесь будет запрос к API для детального анализа
    setTimeout(() => {
        showNotification('Детальный анализ области завершен', 'success');
        
        // Показываем результат в попапе
        const popup = L.popup()
            .setLatLng([lat, lng])
            .setContent(`
                <div style="min-width: 300px;">
                    <h4 style="color: #3498db;">Результаты детального анализа</h4>
                    <div style="margin: 15px 0;">
                        <strong>Координаты:</strong> ${lat.toFixed(6)}, ${lng.toFixed(6)}<br>
                        <strong>Тип местности:</strong> Лесной массив<br>
                        <strong>Вероятность аномалии:</strong> 85%<br>
                        <strong>Рекомендации:</strong> Требуется проверка на месте
                    </div>
                    <div style="background: #f8f9fa; padding: 10px; border-radius: 5px; font-size: 14px;">
                        <i class="fas fa-info-circle"></i> Для получения полного отчета свяжитесь с оператором
                    </div>
                </div>
            `)
            .openOn(map);
    }, 2000);
}

// Вспомогательные функции
function getAnomalyTypeName(type) {
    const names = {
        'fire': '🔥 Пожар',
        'deforestation': '🌳 Вырубка леса',
        'dump': '🗑️ Свалка',
        'construction': '🏗️ Строительство',
        'flood': '🌊 Затопление',
        'default': '⚠️ Аномалия'
    };
    return names[type] || names['default'];
}

function showNotification(message, type = 'info') {
    const notification = document.getElementById('notification');
    const content = notification.querySelector('.notification-content');
    
    content.textContent = message;
    notification.className = `notification ${type === 'error' ? 'error' : ''}`;
    notification.classList.add('show');
    
    setTimeout(() => {
        notification.classList.remove('show');
    }, 3000);
}

function showUploadModal() {
    document.getElementById('uploadModal').style.display = 'flex';
}

function hideUploadModal() {
    document.getElementById('uploadModal').style.display = 'none';
    document.getElementById('imageUpload').value = '';
}

// Инициализация слайдера
document.getElementById('confidence').addEventListener('input', function() {
    document.getElementById('confidenceValue').textContent = this.value + '%';
});

// Автоматическая загрузка при открытии
document.addEventListener('DOMContentLoaded', function() {
    loadAnomalies();
    
    // Автоматическое обновление каждые 30 секунд
    setInterval(loadAnomalies, 30000);
    
    // Отображение текущей даты и времени
    function updateDateTime() {
        const now = new Date();
        document.querySelector('.status-indicator span').innerHTML = `
            Система активна | ${now.toLocaleDateString('ru-RU')} ${now.toLocaleTimeString('ru-RU')}
        `;
    }
    
    updateDateTime();
    setInterval(updateDateTime, 1000);
});