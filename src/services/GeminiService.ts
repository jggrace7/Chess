import { GoogleGenerativeAI } from "@google/generative-ai";

export class GeminiService {
    private genAI: GoogleGenerativeAI;
    private model: any;

    constructor(apiKey: string) {
        this.genAI = new GoogleGenerativeAI(apiKey);
        this.model = this.genAI.getGenerativeModel({ model: "gemini-3-flash-preview" });
    }

    async getAdvice(fen: string, evaluation: string, bestMove: string, moveHistory: string): Promise<string> {
        const prompt = `
You are a Grandmaster Chess Coach. 
The current board state (FEN) is: ${fen}
Stockfish Evaluation: ${evaluation}
Stockfish Best Move: ${bestMove}
Recent Move History: ${moveHistory}

Analyze the position briefly for the player whose turn it is. 
2. Warn about any immediate threats.
3. Keep it concise (max 2-3 sentences). 
AVOID algebraic notation (e.g. dont use 'Bd2', instead say 'Bishop to d2'). Make it easy for a beginner to understand. Be encouraging.`;

        try {
            const result = await this.model.generateContent(prompt);
            const response = await result.response;
            return response.text();
        } catch (error) {
            console.error("Gemini API Error:", error);
            return "I'm having trouble analyzing the board right now. Please check your API key or network connection.";
        }
    }
}
