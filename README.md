TradeIQ — Vision-Based Auto-Logging Plan
This plan aims to replace manual logging of Take Profit (TP) and Stop Loss (SL) with an automated extraction system that reads these values directly from the chart screenshot using local OCR.

Goal
Enable "1-Screenshot Logging" where the trader simply opens the sidebar, and the system:

Captures the TradingView chart.
Uses Tesseract.js (running locally) to scan the price axis.
Extracts the TP, SL, and Entry prices based on visual position and color heuristics.
Auto-fills the log form for immediate confirmation.
User Review Required
IMPORTANT

OCR Accuracy: Local OCR in the browser is good but not perfect. It works best if the trader has their TP/SL labels clearly visible on the right-hand price axis of TradingView.

Performance: Running OCR on a full screenshot can take 2-4 seconds. I will implement a "Smart Crop" that only scans the right side of the chart to speed this up.

Open Questions
WARNING

Color Detection: To distinguish TP from SL, I need to check the color of the labels. Do you want the system to automatically assume the higher price is TP (for Longs) or do you want me to implement a color-sampling check?
Library Size: Tesseract.js will add about 15MB to the extension. Is this acceptable?
Proposed Changes
Core Integration
[NEW] tesseract.min.js: Download and include the Tesseract.js library locally.
[NEW] vision.js: A new module dedicated to image processing, cropping, and OCR extraction.
UI Updates
[MODIFY] sidebar.html: Add a loading state for "Extracting prices from chart..." during the OCR process.
[MODIFY] sidebar.js: Integrate the vision.js logic into the autoCapture flow.
Logic Improvements
[MODIFY] sidebar.js: Update the form to handle auto-extracted values and allow the user to quickly verify/tweak them before confirming.
Verification Plan
Manual Verification
Open a TradingView chart with an active "Long" or "Short" position tool (showing TP/SL labels).
Open TradeIQ.
Verify that the Entry, TP, and SL fields are automatically populated with the correct numbers from the axis.
Test with different price scales (Forex, Crypto, Stocks).

