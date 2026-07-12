# This Dockerfile is for production and works with a GPU

# Use the official Python image
FROM nvidia/cuda:11.2.2-cudnn8-runtime-ubuntu20.04

ENV DEBIAN_FRONTEND=noninteractive

# Install Python 3.9 and pip
RUN apt-get update && \
    apt-get install -y --no-install-recommends \
      libgl1 \
      libxrender1 \
      libxext6 \
      libsm6 \
      libice6 \
      libx11-6 \
      libxi6 \
      software-properties-common && \
    add-apt-repository ppa:deadsnakes/ppa && \
    apt-get update && \
    apt-get install -y --no-install-recommends \
      python3.9 \
      python3.9-distutils \
      python3.9-venv \
      curl && \
    curl -sS https://bootstrap.pypa.io/get-pip.py | python3.9 && \
    rm -rf /var/lib/apt/lists/*


# Set python3 and pip3 to point to python3.9 and pip3.9
RUN update-alternatives --install /usr/bin/python3 python3 /usr/bin/python3.9 2 && \
    update-alternatives --install /usr/bin/pip3 pip3 /usr/local/bin/pip3 2

# Verify versions
RUN python3 --version && pip3 --version


# Set the working directory
WORKDIR /app

# Copy the requirements file and install dependencies
COPY requirements.txt ./
RUN pip install --no-cache-dir -r requirements.txt

# Copy the current directory contents into the container at /app
COPY . .

# Expose the port the app runs on
EXPOSE 8000

# Command to run the application
CMD ["uvicorn", "app.main:app", "--host", "0.0.0.0", "--port", "8000"]