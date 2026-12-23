import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { AIResponseParseError } from "@/lib/ai/errors";

const create = vi.fn();

vi.mock("@anthropic-ai/sdk", () => ({
	default: class {
		messages = { create };
	},
}));

const textReply = (text: string) => ({
	stop_reason: "end_turn",
	content: [{ type: "text", text }],
});

describe("claude provider", () => {
	let savedKey: string | undefined;

	beforeEach(() => {
		savedKey = process.env.ANTHROPIC_API_KEY;
		process.env.ANTHROPIC_API_KEY = "test-key";
		create.mockReset();
	});

	afterEach(() => {
		if (savedKey === undefined) delete process.env.ANTHROPIC_API_KEY;
		else process.env.ANTHROPIC_API_KEY = savedKey;
	});

	// claude-3-haiku-20240307 was retired on 2026-04-20; requests to it fail.
	it("chat uses claude-haiku-5-5", async () => {
		create.mockResolvedValue(textReply("Hallo"));
		const { generateChatResponse } = await import("@/lib/ai/claude");

		await generateChatResponse([{ role: "user", content: "Hi" }], "tutor");

		expect(create.mock.calls[0][0].model).toBe("claude-haiku-5-5");
	});

	it("structured output uses claude-haiku-5-5", async () => {
		create.mockResolvedValue({
			stop_reason: "tool_use",
			content: [{ type: "tool_use", name: "json_output", input: { ok: true } }],
		});
		const { generateStructuredOutput } = await import("@/lib/ai/claude");

		await generateStructuredOutput("prompt", "{ ok: boolean }");

		expect(create.mock.calls[0][0].model).toBe("claude-haiku-5-5");
	});

	// Haiku 5.5 thinks by default and thinking counts toward max_tokens, so the
	// chat route sets a low effort and leaves room for thinking plus the answer.
	// Non-default sampling parameters are a 400 on Haiku 5.5.
	it("chat sets low effort, room for thinking, and no sampling params", async () => {
		create.mockResolvedValue(textReply("Hallo"));
		const { generateChatResponse } = await import("@/lib/ai/claude");

		await generateChatResponse([{ role: "user", content: "Hi" }], "tutor");

		const params = create.mock.calls[0][0];
		expect(params.output_config).toEqual({ effort: "low" });
		expect(params.max_tokens).toBeGreaterThanOrEqual(4096);
		expect(params).not.toHaveProperty("temperature");
		expect(params).not.toHaveProperty("top_p");
		expect(params).not.toHaveProperty("top_k");
	});

	it("chat returns the text block when a thinking block comes first", async () => {
		create.mockResolvedValue({
			stop_reason: "end_turn",
			content: [
				{ type: "thinking", thinking: "", signature: "sig" },
				{ type: "text", text: "Guten Tag" },
			],
		});
		const { generateChatResponse } = await import("@/lib/ai/claude");

		await expect(
			generateChatResponse([{ role: "user", content: "Hi" }], "tutor")
		).resolves.toBe("Guten Tag");
	});

	// A safety decline is HTTP 200 with stop_reason "refusal"; surface it
	// instead of returning partial text or a vague "empty response".
	it("chat reports a refusal as a refusal", async () => {
		create.mockResolvedValue({
			stop_reason: "refusal",
			stop_details: { type: "refusal", category: "general_harms", explanation: null },
			content: [{ type: "text", text: "partial" }],
		});
		const { generateChatResponse } = await import("@/lib/ai/claude");

		await expect(
			generateChatResponse([{ role: "user", content: "Hi" }], "tutor")
		).rejects.toThrow(/declined/i);
	});

	it("structured output reports a refusal as a refusal", async () => {
		create.mockResolvedValue({
			stop_reason: "refusal",
			stop_details: { type: "refusal", category: null, explanation: null },
			content: [],
		});
		const { generateStructuredOutput } = await import("@/lib/ai/claude");

		await expect(generateStructuredOutput("prompt", "{}")).rejects.toThrow(/declined/i);
	});

	// A tool call cut off by max_tokens carries incomplete JSON; treat it as a
	// parse failure so the router retries or moves to the next provider.
	it("structured output rejects a tool call cut off by max_tokens", async () => {
		create.mockResolvedValue({
			stop_reason: "max_tokens",
			content: [{ type: "tool_use", name: "json_output", input: { isCorrect: true } }],
		});
		const { generateStructuredOutput } = await import("@/lib/ai/claude");

		await expect(generateStructuredOutput("prompt", "{}")).rejects.toBeInstanceOf(
			AIResponseParseError
		);
	});
});
