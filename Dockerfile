FROM python:3.9-slim

# Create a non-root user for Hugging Face compatibility
RUN useradd -m -u 1000 user
WORKDIR /app

# Install system dependencies required by TensorFlow and Pillow
RUN apt-get update && apt-get install -y \
    build-essential \
    libgl1-mesa-glx \
    libglib2.0-0 \
    && rm -rf /var/lib/apt/lists/*

# Copy and install Python dependencies
COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt

# Copy all application files and set ownership to the non-root user
COPY --chown=user:user . .

# Ensure the uploads directory exists and is owned by the non-root user
RUN mkdir -p /app/uploads && chown -R user:user /app

# Switch to the non-root user
USER user

# Set environment variables
ENV PORT=7860
ENV HOME=/home/user

# Expose the default Hugging Face Spaces port
EXPOSE 7860

# Command to launch the Flask application
CMD ["python", "app.py"]
