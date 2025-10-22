# VidPrompt Studio - Desktop App Build Instructions

Follow these instructions carefully to set up your development environment, run the app for testing, and package it for distribution on Windows.

### **Prerequisites**
*   **Node.js:** Make sure you have Node.js and npm installed. You can download it from [nodejs.org](https://nodejs.org/).

---

### **Step 1: Set Up the Project Structure**

1.  Create a new, empty folder for your project, for example, `vidprompt-studio-desktop`.
2.  Inside this folder, create the following directory structure:
    ```
    /vidprompt-studio-desktop
    |-- /electron/
    |-- /ffmpeg/
    |-- /public/
    |-- /src/
    |   |-- /components/
    |   |-- /services/
    ```
3.  Place all the files from this response into their correct locations. For example, `main.js` and `preload.js` go into the `/electron` folder, `App.tsx` goes into `/src`, all other components go into `/src/components`, etc.
4.  The `package.json`, `tsconfig.json`, `.gitignore` and this `BUILD_INSTRUCTIONS.md` file should be at the very root of the `vidprompt-studio-desktop` folder.

---

### **Step 2: Install Project Dependencies**

1.  Open your terminal or command prompt.
2.  Navigate into your project folder: `cd vidprompt-studio-desktop`
3.  Run the following command to install all the necessary packages defined in `package.json`:
    ```bash
    npm install
    ```
    This will take a few minutes and create a `node_modules` folder.

---

### **Step 3: Add the Native FFmpeg Executable**

1.  Go to the official FFmpeg builds website: [https://www.gyan.dev/ffmpeg/builds/](https://www.gyan.dev/ffmpeg/builds/).
2.  Download the **`ffmpeg-release-full.7z`** file.
3.  Unzip the downloaded file. Inside the `bin` folder, you will find `ffmpeg.exe`.
4.  Copy **only `ffmpeg.exe`** and place it inside the `/ffmpeg/` directory you created in Step 1. Your project should now have this file: `vidprompt-studio-desktop/ffmpeg/ffmpeg.exe`.

---

### **Step 4: Configure Your Gemini API Key**

1.  In the root of your project folder (`vidprompt-studio-desktop`), create a new file named `.env`.
2.  Open this file and add your Gemini API key like this:
    ```
    API_KEY=YOUR_GEMINI_API_KEY_HERE
    ```
    Replace `YOUR_GEMINI_API_KEY_HERE` with your actual key. The application will securely read this key from the file.

---

### **Step 5: Run the App in Development Mode**

You're all set! To run your application for testing and development, run this command from your terminal in the project's root directory:

```bash
npm start
```

This command will first build your React code into a `bundle.js` file and then launch the Electron application window. You should see your app running just like before, but now with native capabilities!

---

### **Step 6: Build the Windows Installer (.exe)**

When you are ready to distribute your application, you can create a professional Windows installer.

1.  Make sure you have stopped the development server (press `Ctrl + C` in the terminal).
2.  Run the following command:
    ```bash
    npm run dist
    ```
3.  This process will use `electron-builder` to package your entire application. It will take a few minutes.
4.  When it's finished, you will find a new `/dist` folder in your project. Inside this folder, you will find the installer, something like `VidPrompt Studio Setup 1.0.0.exe`.

You can now share this installer with anyone to install and run your application on their Windows machine.
