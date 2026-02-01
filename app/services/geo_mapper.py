import numpy as np
from typing import Tuple, List, Optional
import json

class GeoMapper:
    """Класс для преобразования координат между пикселями и географическими координатами"""
    
    def __init__(self, 
                 image_size: Tuple[int, int] = (1024, 1024),
                 geo_bounds: Tuple[float, float, float, float] = (55.0, 37.0, 56.0, 38.0)):
        """
        Args:
            image_size: (ширина, высота) в пикселях
            geo_bounds: (lat_min, lon_min, lat_max, lon_max) в градусах
        """
        self.image_width, self.image_height = image_size
        self.lat_min, self.lon_min, self.lat_max, self.lon_max = geo_bounds
        
    def pixel_to_geo(self, x: float, y: float) -> Tuple[float, float]:
        """Преобразование пиксельных координат в географические (широта, долгота)"""
        # Нормализация координат (0-1)
        x_norm = x / self.image_width
        y_norm = y / self.image_height
        
        # Линейная интерполяция
        lon = self.lon_min + x_norm * (self.lon_max - self.lon_min)
        lat = self.lat_min + (1 - y_norm) * (self.lat_max - self.lat_min)  # Ось Y инвертирована
        
        return round(lat, 6), round(lon, 6)
    
    def geo_to_pixel(self, lat: float, lon: float) -> Tuple[float, float]:
        """Преобразование географических координат в пиксельные"""
        # Нормализация координат (0-1)
        x_norm = (lon - self.lon_min) / (self.lon_max - self.lon_min)
        y_norm = 1 - (lat - self.lat_min) / (self.lat_max - self.lat_min)  # Ось Y инвертирована
        
        # Преобразование в пиксели
        x = x_norm * self.image_width
        y = y_norm * self.image_height
        
        return x, y
    
    def bbox_to_geo(self, bbox: Tuple[float, float, float, float]) -> List[Tuple[float, float]]:
        """Преобразование bounding box в географические координаты углов"""
        x1, y1, x2, y2 = bbox
        top_left = self.pixel_to_geo(x1, y1)
        bottom_right = self.pixel_to_geo(x2, y2)
        top_right = self.pixel_to_geo(x2, y1)
        bottom_left = self.pixel_to_geo(x1, y2)
        
        return [top_left, top_right, bottom_right, bottom_left, top_left]
    
    @staticmethod
    def create_from_metadata(metadata: dict) -> 'GeoMapper':
        """Создание маппера из метаданных изображения"""
        width = metadata.get('width', 1024)
        height = metadata.get('height', 1024)
        
        # Парсим координаты из метаданных, если есть
        coordinates = metadata.get('coordinates')
        if coordinates:
            try:
                # Пытаемся распарсить координаты
                if isinstance(coordinates, str):
                    coords = json.loads(coordinates.replace("'", '"'))
                else:
                    coords = coordinates
                
                # Пример: coords = [lat_min, lon_min, lat_max, lon_max]
                if isinstance(coords, list) and len(coords) == 4:
                    return GeoMapper((width, height), tuple(coords))
            except:
                pass
        
        # Дефолтные координаты (Москва регион)
        return GeoMapper((width, height), (55.0, 37.0, 56.0, 38.0))