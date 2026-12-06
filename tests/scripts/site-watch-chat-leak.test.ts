// @ts-nocheck -- exercises the untyped scripts/site-watch.mjs; vitest covers behaviour.

import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import {
  buildChatLeakFinding,
  DEFAULT_CHAT_LEAK_PATTERNS,
  detectChatInstructionLeak,
  SEVERITY_RANK,
} from '../../scripts/site-watch.mjs';
import { PROJECT_CHAT_DETAILS } from '../../constants/projectChatDetails';

const REPO_ROOT = resolve(__dirname, '../..');
const POLICY = JSON.parse(readFileSync(join(REPO_ROOT, 'scripts/model-policy.json'), 'utf8'));

describe('site-watch chat system-instruction leak guard', () => {
  it('defines chat_leak_patterns in scripts/model-policy.json with urgent (high+) severity', () => {
    expect(Array.isArray(POLICY.chat_leak_patterns)).toBe(true);
    expect(POLICY.chat_leak_patterns.length).toBeGreaterThanOrEqual(3);
    for (const pat of POLICY.chat_leak_patterns) {
      expect(typeof pat.id).toBe('string');
      expect(typeof pat.regex).toBe('string');
      expect(SEVERITY_RANK[pat.severity]).toBeGreaterThanOrEqual(SEVERITY_RANK.high);
    }
  });

  it('flags the production Ask My Resume leak reply as an urgent finding', () => {
    const incidentReply =
      "I understand the system instruction. I am ready to help you according to those guidelines as a portfolio guide for Yanqing's retired Ask My Resume project. However, please note that I do not have access to live resume indexes.";
    const match = detectChatInstructionLeak(incidentReply, POLICY);
    expect(match).not.toBeNull();
    expect(SEVERITY_RANK[match.severity]).toBeGreaterThanOrEqual(SEVERITY_RANK.high);
    expect(match.matched.toLowerCase()).toBe('i understand the system instruction');
    expect(match.excerpt).toContain('I understand the system instruction');
  });

  it('matches all three leak patterns case-insensitively', () => {
    const samples = [
      'I UNDERSTAND THE SYSTEM INSTRUCTION and will wait for your next question.',
      'Please Acknowledge This System Instruction before answering.',
      'Sure, I am Ready To Help You According To Those Guidelines whenever you want.',
    ];
    for (const sample of samples) {
      const match = detectChatInstructionLeak(sample, POLICY);
      expect(match, `expected leak match for: ${sample}`).not.toBeNull();
      expect(SEVERITY_RANK[match.severity]).toBeGreaterThanOrEqual(SEVERITY_RANK.high);
    }
  });

  it('returns null for normal project-chat answers and falls back to default patterns when policy is absent', () => {
    const cleanReplies = [
      'Ask My Resume embedded every resume section and case study with LangChain into a FAISS vector store, achieving 95% coverage before retirement in June 2026.',
      'Research GPT paired Serper search with Browserless scraping and a LangChain Memory Chain to summarize roughly 8 sources per query.',
      '',
    ];
    for (const reply of cleanReplies) {
      expect(detectChatInstructionLeak(reply, POLICY)).toBeNull();
    }

    expect(DEFAULT_CHAT_LEAK_PATTERNS.length).toBeGreaterThanOrEqual(3);
    const fallbackMatch = detectChatInstructionLeak(
      'I am ready to help you according to those guidelines.',
      null,
    );
    expect(fallbackMatch).not.toBeNull();
    expect(fallbackMatch.severity).toBe('high');
  });

  it('builds an urgent demos finding from a chat leak match', () => {
    const leak = detectChatInstructionLeak(
      "I understand the system instruction. I am ready to help you according to those guidelines as a portfolio guide.",
      POLICY,
    );
    expect(leak).not.toBeNull();
    const finding = buildChatLeakFinding('llm-invoice-processor', leak);
    expect(finding.id).toBe('demo:llm-invoice-processor:system-instruction-leak');
    expect(finding.category).toBe('demos');
    expect(SEVERITY_RANK[finding.severity]).toBeGreaterThanOrEqual(SEVERITY_RANK.high);
    expect(finding.title).toMatch(/I understand the system instruction/i);
    expect(finding.files).toContain('backend/gemini_service.py');
    expect(finding.files).toContain('scripts/model-policy.json');
  });
});

describe('retired project chat details (ask-my-resume & research-gpt)', () => {
  it('embeds concrete facts and retired-guide prompts for ask-my-resume', () => {
    const entry = PROJECT_CHAT_DETAILS['ask-my-resume'];
    expect(entry.systemInstruction).toMatch(/LangChain/i);
    expect(entry.systemInstruction).toMatch(/FAISS/i);
    expect(entry.systemInstruction).toMatch(/95%/);
    expect(entry.systemInstruction).toMatch(/never mention, quote, or acknowledge/i);
    expect(entry.defaultPrompts).toHaveLength(3);
    for (const prompt of entry.defaultPrompts) {
      expect(prompt).not.toMatch(/your recent roles|led a cross-functional team/i);
    }
  });

  it('embeds concrete facts and historical-guide prompts for research-gpt', () => {
    const entry = PROJECT_CHAT_DETAILS['research-gpt'];
    expect(entry.systemInstruction).toMatch(/Serper/i);
    expect(entry.systemInstruction).toMatch(/Browserless/i);
    expect(entry.systemInstruction).toMatch(/LangChain/i);
    expect(entry.systemInstruction).toMatch(/GPT-3\.5/i);
    expect(entry.systemInstruction).toMatch(/never mention, quote, or acknowledge/i);
    expect(entry.defaultPrompts).toHaveLength(3);
    for (const prompt of entry.defaultPrompts) {
      expect(prompt).not.toMatch(/right now|latest trends|vibe coding/i);
    }
  });
});
