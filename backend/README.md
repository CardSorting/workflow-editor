# Dreamflow Backend

This is the Django backend for the Dreamflow application.

## Setup

1.  **Create a virtual environment:**
    ```bash
    python -m venv venv
    source venv/bin/activate  # On Windows: venv\Scripts\activate
    ```

2.  **Install dependencies:**
    ```bash
    pip install -r requirements.txt
    ```

3.  **Apply migrations:**
    ```bash
    python manage.py makemigrations workflows generations
    python manage.py migrate
    ```

4.  **Create a superuser (optional, for admin access):**
    ```bash
    python manage.py createsuperuser
    ```

5.  **Run the server:**
    ```bash
    python manage.py runserver 0.0.0.0:8000
    ```

## API Endpoints

-   `GET /api/workflows/node-types/`: Get ComfyUI node definitions.
-   `POST /api/workflows/execute-visual/`: Execute a workflow.
-   `GET /api/generations/gallery/`: List user's gallery images.
-   `POST /api/generations/gallery/save/`: Save a generated image to the gallery.

## Notes

-   This backend uses SQLite for development (`db.sqlite3`).
-   Authentication is handled via Django sessions for localhost.
-   For production, ensure `ALLOWED_HOSTS` and `CORS_ALLOWED_ORIGINS` are configured correctly in `core/settings.py`.
