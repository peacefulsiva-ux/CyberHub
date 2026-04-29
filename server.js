const express = require("express");
const cors = require("cors");
const { GoogleGenerativeAI } = require("@google/generative-ai");
require("dotenv").config();

const app = express();
app.use(cors());
app.use(express.json());

const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY);

app.post("/analyze", async (req, res) => {
    try {
        const { text } = req.body;
        const model = genAI.getGenerativeModel({ model: "gemini-3.1-flash-lite-preview" });

        const prompt = `Perform forensic linguistic analysis on the text below. 
        Return ONLY a raw JSON object with "aiProbability" (0-100) and "verdict" ("AI Generated" or "Human Written").
        Text: "${text.substring(0, 5000)}"`;

        const result = await model.generateContent(prompt);
        let responseText = await result.response.text();
        
        // Clean markdown if present
        const cleanJson = responseText.replace(/```json|```/g, "").trim();
        const data = JSON.parse(cleanJson);

        res.json(data);
    } catch (err) {
        console.error(err);
        res.status(500).json({ error: "Forensic failure" });
    }
});

app.listen(3000, () => console.log("CyberHub Backend: 3000"));