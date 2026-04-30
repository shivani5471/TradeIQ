/**
 * TradeIQ Vision Engine
 * Uses Tesseract.js to extract trade levels from chart screenshots.
 */

const VisionEngine = {
  /**
   * Multi-pass aggressive OCR solving
   */
  extractLevels: async (screenshotUrl) => {
    return new Promise(async (resolve, reject) => {
      try {
        const img = new Image();
        img.onload = async () => {
          const canvas = document.createElement('canvas');
          const ctx = canvas.getContext('2d');
          const cropWidth = img.width * 0.12;
          const cropX = img.width - cropWidth;
          canvas.width = cropWidth;
          canvas.height = img.height;

          const worker = await Tesseract.createWorker('eng');
          await worker.setParameters({ tessedit_char_whitelist: '0123456789.', tessedit_pageseg_mode: '11' });

          const attemptSolve = async (filter) => {
            ctx.filter = filter;
            ctx.clearRect(0, 0, canvas.width, canvas.height);
            ctx.drawImage(img, cropX, 0, cropWidth, img.height, 0, 0, cropWidth, img.height);
            const { data: { text } } = await worker.recognize(canvas);
            return text.split(/[\n\s]+/).map(s => parseFloat(s.replace(/[^0-9.]/g, ''))).filter(n => n > 1);
          };

          // Pass 1: Inverted High Contrast (Standard for TradingView Dark Mode)
          let numbers = await attemptSolve('grayscale(100%) contrast(300%) invert(100%)');
          
          // Pass 2: Normal High Contrast (For Light Mode)
          if (numbers.length < 2) {
            numbers = await attemptSolve('grayscale(100%) contrast(300%)');
          }

          // Pass 3: Ultra Brightness (For subtle labels)
          if (numbers.length < 2) {
            numbers = await attemptSolve('grayscale(100%) brightness(150%) contrast(200%)');
          }

          await worker.terminate();

          if (numbers.length >= 2) {
            const uniqueSorted = [...new Set(numbers)].sort((a, b) => b - a);
            resolve({ success: true, levels: uniqueSorted });
          } else {
            resolve({ success: false, message: "OCR could not resolve levels from SS." });
          }
        };
        img.onerror = reject;
        img.src = screenshotUrl;
      } catch (error) {
        console.error('Vision Solve Error:', error);
        resolve({ success: false, error });
      }
    });
  }
};

window.VisionEngine = VisionEngine;
