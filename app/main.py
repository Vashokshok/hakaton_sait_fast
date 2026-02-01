from fastapi import FastAPI
from fastapi.staticfiles import StaticFiles
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse, HTMLResponse
import uvicorn
import os

# Создаем директории
os.makedirs("app/static", exist_ok=True)
os.makedirs("data/raw", exist_ok=True)
os.makedirs("data/processed", exist_ok=True)

# Создаем минимальный index.html если его нет
index_path = "app/static/index.html"
if not os.path.exists(index_path):
    with open(index_path, "w", encoding="utf-8") as f:
        f.write("""<!DOCTYPE html>
<html>
<head><title>Geo Detector</title></head>
<body>
    <h1>✅ Система работает!</h1>
    <p>Перейдите на <a href="/docs">/docs</a> для API</p>
</body>
</html>""")

app = FastAPI(title="Geo Anomaly Detector", debug=True)

# CORS
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Статические файлы
app.mount("/static", StaticFiles(directory="app/static", html=True), name="static")

# Маршруты
@app.get("/")
async def root():
    return {"message": "Geo Anomaly Detection System", "status": "running"}

@app.get("/ui")
async def get_ui():
    """Прямой доступ к интерфейсу"""
    return FileResponse("app/static/index.html")

@app.get("/health")
async def health_check():
    return {"status": "healthy", "database": "SQLite"}

# Импорт API (если нет ошибок)
try:
    from app.api import images, analysis, anomalies
    app.include_router(images.router, prefix="/api")
    app.include_router(analysis.router, prefix="/api")
    app.include_router(anomalies.router, prefix="/api")
    print("✅ API роутеры загружены")
except Exception as e:
    print(f"⚠️ Ошибка загрузки API: {e}")

# Инициализация БД (если нет ошибок)
try:
    from app.core.databace import Base, engine
    from app.models import image, anomaly
    Base.metadata.create_all(bind=engine)
    print("✅ База данных создана")
except Exception as e:
    print(f"⚠️ Ошибка БД: {e}")

if __name__ == "__main__":
    print("\n🌐 Запуск сервера...")
    print("👉 Главная страница: http://localhost:8000")
    print("👉 Интерфейс: http://localhost:8000/static/")
    print("👉 Документация: http://localhost:8000/docs")
    print("👉 API тест: http://localhost:8000/health")
    print("\nНажмите Ctrl+C для остановки\n")
    
    # БЫЛО:
    # uvicorn.run(app, host="0.0.0.0", port=8000, reload=True)
    
    # СТАЛО:
    uvicorn.run("app.main:app", host="0.0.0.0", port=8000, reload=True)