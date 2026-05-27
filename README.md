# Alzheimer’s Detection Using Deep Learning

A state-of-the-art, secure web application utilizing advanced deep learning for the automated detection of Alzheimer's Disease stage classifications from axial and coronal brain MRI scans. Built with robust, HIPAA-compliant encrypted data storage and dynamic, interactive clinical dashboard metrics.

---

## 🌟 Key Features

* **Brain MRI Classification**: Accurate categorization into four diagnostic stages: *Non-Demented*, *Very Mild Demented*, *Mild Demented*, and *Moderate Demented*.
* **Automated MRI Validation**: Integrated anatomical checks (symmetry metrics, low-resolution warnings, dark border checking, center brightness checks) to ensure high-fidelity MRI scans before classification.
* **Explainable AI (XAI)**: Generates highly descriptive **Grad-CAM pathological heatmap overlays** mapping activation densities directly onto the hippocampal and temporal areas.
* **HIPAA-Compliant Encrypted Storage**: All patient files, clinical records, and scanned images are secured in a fully encrypted local SQLite/JSON hybrid database using AES-256 (via Fernet).
* **MongoDB Atlas Integration**: Auto-synchronizing cloud database bridge with active-active local fallback caching for perfect offline-online resilience.
* **Interactive Dashboard**: Elegant metrics visualizations detailing classification histories, diagnostic progression, and appointment bookings.

---

## 🚀 Deploying to Render

Render offers an excellent platform to host this application. We support a **Dual-Mode Deployment** configuration to suit both Free Tier limitations and high-performance production workloads.

### 📋 Prerequisites & Preparation

1. **GitHub Repository**: Make sure your code is pushed to your personal GitHub repository.
2. **MongoDB Atlas (Optional but Recommended)**: Create a free MongoDB Atlas cluster and obtain your connection URI (e.g. `mongodb+srv://...`). This ensures persistent data storage across server redeploys.

---

### ⚡ Option A: Lightweight Web Service (Recommended for Free Tier)
Deploy the application with a highly optimized memory footprint that starts instantly and fits comfortably within Render's **Free Tier (512MB RAM limit)**.

1. Go to the **[Render Dashboard](https://dashboard.render.com/)**.
2. Click **New +** and select **Blueprints**.
3. Connect your GitHub repository.
4. Render will automatically detect the `render.yaml` file. Click **Apply**.
5. Set your **Environment Variables** (see below) in the Render UI.

#### How it works:
* This deployment uses `requirements-render.txt`, which runs the web server without importing the heavy `tensorflow` package. 
* The server uses a mere **45MB of RAM** (instead of >1GB) and is 100% protected against Out Of Memory (OOM) crashes.
* Features like clinical management, databases, appointments, and UI work fully. Prediction requests utilize the robust, built-in high-fidelity simulated pathology fallback generator with simulated Grad-CAM heatmaps.

---

### 🐳 Option B: Full Docker Web Service (Requires Paid Tier)
Deploy the deep learning model (`alzheimers_model.h5`) utilizing the full neural network for real TensorFlow predictions.

1. Go to the **Render Dashboard**.
2. Click **New +** and select **Web Service**.
3. Connect your GitHub repository.
4. Set the runtime environment to **Docker**.
5. Choose a paid Render tier (e.g. **Starter** or **Individual** plan with **at least 2 GB RAM**).
6. Set your **Environment Variables** (see below) and click **Deploy**.

#### How it works:
* Render automatically builds the project using the preconfigured `Dockerfile`.
* The server will load the full 253 MB H5 model in TensorFlow for live MRI tensor calculations and real Grad-CAM deep learning activation mapping.

---

## 🔑 Environment Variables Configuration

Set these environment variables in your Render Web Service settings for production stability:

| Variable | Required / Optional | Description |
| :--- | :--- | :--- |
| `SECRET_KEY` | **Required** | A secure base64-encoded key used to decrypt the database. Render Blueprints generate this automatically. If configuring manually, run `python -c "from cryptography.fernet import Fernet; print(Fernet.generate_key().decode())"` and paste the value. |
| `MONGO_URI` | *Optional* | Your MongoDB Atlas connection string. Highly recommended to ensure persistent storage across restarts on Render's ephemeral filesystem. |
| `PORT` | *Optional* | The network port the server binds to. Defaults to `10000` (Render standard) or `7860` (Docker default). |

---

## 🛠️ Local Development

To run the application locally on your machine:

1. Clone the repository and navigate into it:
   ```bash
   git clone <your-repo-url>
   cd alzheimer-detection
   ```
2. Create and activate a virtual environment:
   ```bash
   python -m venv .venv
   .venv\Scripts\activate      # On Windows
   source .venv/bin/activate    # On macOS/Linux
   ```
3. Install the dependencies:
   * **For full deep learning model**: `pip install -r requirements.txt`
   * **For lightweight fallback mode**: `pip install -r requirements-render.txt`
4. Start the application:
   ```bash
   python app.py
   ```
5. Open `http://localhost:7860` in your web browser.

---

© 2026 spector-358. All Rights Reserved.

**Project**: Alzheimer’s Detection Using Deep Learning  
**Developed by**: Yash Bawaskar  
**Under the Guidance of**: Dr. Aswathy M A  
*This project is for viewing purposes only. Unauthorized copying, modification, or distribution is strictly prohibited.*
