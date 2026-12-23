import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

// vi.mock factories run before this file's own code, so the mocks are hoisted too.
const providers = vi.hoisted(() => {
	const mockProvider = () => ({ generateChatResponse: vi.fn(), generateStructuredOutput: vi.fn() });
	return { gemini: mockProvider(), groq: mockProvider(), claude: mockProvider() };
});

vi.mock("@/lib/ai/gemini", () => providers.gemini);
vi.mock("@/lib/ai/groq", () => providers.groq);
vi.mock("@/lib/ai/claude", () => providers.claude);

// ai.ts keeps provider state at module level; load a fresh copy per test.
async function loadAi() {
	vi.resetModules();
	return import("@/lib/ai");
}

const messages = [{ role: "user" as const, content: "Hallo" }];

beforeEach(() => {
	vi.useFakeTimers();
	vi.setSystemTime(new Date("2026-12-23T08:00:00Z"));
	delete process.env.AI_PROVIDER_ORDER;
	for (const provider of Object.values(providers)) {
		provider.generateChatResponse.mockReset();
		provider.generateStructuredOutput.mockReset();
	}
});

afterEach(() => {
	vi.useRealTimers();
});

describe("AI provider cooldown", () => {
	it("skips a rate-limited provider on the next request", async () => {
		const ai = await loadAi();
		providers.gemini.generateChatResponse.mockRejectedValue(new ai.AIRateLimitError("limit"));
		providers.groq.generateChatResponse.mockResolvedValue("from groq");

		await expect(ai.generateTutorResponse(messages, "A1")).resolves.toBe("from groq");
		await expect(ai.generateTutorResponse(messages, "A1")).resolves.toBe("from groq");

		expect(providers.gemini.generateChatResponse).toHaveBeenCalledTimes(1);
		expect(providers.groq.generateChatResponse).toHaveBeenCalledTimes(2);
	});

	it("tries the provider first again once 60 seconds have passed", async () => {
		const ai = await loadAi();
		providers.gemini.generateChatResponse
			.mockRejectedValueOnce(new ai.AIRateLimitError("limit"))
			.mockResolvedValue("from gemini");
		providers.groq.generateChatResponse.mockResolvedValue("from groq");

		await ai.generateTutorResponse(messages, "A1");
		vi.advanceTimersByTime(59_000);
		await expect(ai.generateTutorResponse(messages, "A1")).resolves.toBe("from groq");
		vi.advanceTimersByTime(1_000);
		await expect(ai.generateTutorResponse(messages, "A1")).resolves.toBe("from gemini");
	});

	it("still tries every provider when all of them are cooling down", async () => {
		const ai = await loadAi();
		for (const provider of Object.values(providers)) {
			provider.generateChatResponse.mockRejectedValueOnce(new ai.AIRateLimitError("limit"));
		}
		await expect(ai.generateTutorResponse(messages, "A1")).rejects.toThrow(
			"AI sementara tidak tersedia"
		);

		providers.gemini.generateChatResponse.mockResolvedValue("from gemini");
		await expect(ai.generateTutorResponse(messages, "A1")).resolves.toBe("from gemini");
	});

	it("applies the same cooldown to writing evaluation", async () => {
		const ai = await loadAi();
		const evaluation = { isCorrect: true, score: 100, feedback: "Bagus", corrections: [] };
		providers.gemini.generateStructuredOutput.mockRejectedValue(new ai.AIRateLimitError("limit"));
		providers.groq.generateStructuredOutput.mockResolvedValue(evaluation);

		await ai.evaluateWriting("Ich bin hier.", "Saya di sini.", "A1");
		await ai.evaluateWriting("Ich bin hier.", "Saya di sini.", "A1");

		expect(providers.gemini.generateStructuredOutput).toHaveBeenCalledTimes(1);
		expect(providers.groq.generateStructuredOutput).toHaveBeenCalledTimes(2);
	});
});
