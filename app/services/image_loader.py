import cv2
import numpy as np
from PIL import Image, ExifTags
import os
from typing import Tuple, Optional, Dict
import json

class ImageLoader:
    @staticmethod
    def load_image(filepath: str) -> Optional[np.ndarray]:
        """Загрузка спутникового снимка с поддержкой разных форматов"""
        if not os.path.exists(filepath):
            print(f"File not found: {filepath}")
            return None
        
        try:
            # Пробуем разные методы загрузки
            if filepath.lower().endswith(('.tif', '.tiff')):
                # Для GeoTIFF используем rasterio или PIL
                from PIL import Image
                img = Image.open(filepath)
                image = np.array(img)
                if len(image.shape) == 2:  # Grayscale
                    image = cv2.cvtColor(image, cv2.COLOR_GRAY2RGB)
            else:
                # Для других форматов используем OpenCV
                image = cv2.imread(filepath, cv2.IMREAD_UNCHANGED)
                if image is not None:
                    if len(image.shape) == 2:  # Grayscale
                        image = cv2.cvtColor(image, cv2.COLOR_GRAY2RGB)
                    else:
                        image = cv2.cvtColor(image, cv2.COLOR_BGR2RGB)
            
            return image
        except Exception as e:
            print(f"Error loading image {filepath}: {e}")
            return None
    
    @staticmethod
    def get_image_metadata(filepath: str) -> Dict:
        """Извлечение метаданных из изображения, включая GPS данные"""
        metadata = {
            'width': 0,
            'height': 0,
            'format': 'unknown',
            'coordinates': None,
            'resolution': 1.0
        }
        
        try:
            with Image.open(filepath) as img:
                metadata['width'] = img.width
                metadata['height'] = img.height
                metadata['format'] = img.format
                
                # Пытаемся извлечь EXIF данные (GPS координаты)
                exif_data = img._getexif()
                if exif_data:
                    # Ищем GPS тег
                    for tag, value in exif_data.items():
                        tag_name = ExifTags.TAGS.get(tag, tag)
                        if tag_name == 'GPSInfo':
                            metadata['coordinates'] = str(value)
                            break
                
                # Для спутниковых снимков можно добавить чтение гео-метаданных
                # через rasterio, но для простоты оставим так
                
        except Exception as e:
            print(f"Error reading metadata from {filepath}: {e}")
        
        return metadata
    
    @staticmethod
    def save_processed_image(image: np.ndarray, filename: str) -> str:
        """Сохранение обработанного изображения"""
        output_dir = "data/processed"
        os.makedirs(output_dir, exist_ok=True)
        
        output_path = os.path.join(output_dir, filename)
        
        # Конвертируем обратно в BGR для OpenCV сохранения
        if len(image.shape) == 3:
            image_bgr = cv2.cvtColor(image, cv2.COLOR_RGB2BGR)
        else:
            image_bgr = image
            
        cv2.imwrite(output_path, image_bgr)
        return output_path
    
    @staticmethod
    def resize_image(image: np.ndarray, max_size: Tuple[int, int] = (1024, 1024)) -> np.ndarray:
        """Изменение размера изображения с сохранением пропорций"""
        height, width = image.shape[:2]
        
        if height > max_size[0] or width > max_size[1]:
            # Вычисляем новые размеры с сохранением пропорций
            ratio = min(max_size[0] / height, max_size[1] / width)
            new_width = int(width * ratio)
            new_height = int(height * ratio)
            
            return cv2.resize(image, (new_width, new_height), interpolation=cv2.INTER_AREA)
        
        return image