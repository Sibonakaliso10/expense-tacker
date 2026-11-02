import { describe, expect, it } from 'vitest';
import { HELP_FAQ, HELP_TOPICS } from './helpTopics';

describe('helpTopics', () => {
  it('includes getting started and settings topics', () => {
    const ids = HELP_TOPICS.map((topic) => topic.id);
    expect(ids).toContain('getting-started');
    expect(ids).toContain('settings');
    expect(HELP_TOPICS.every((topic) => topic.items.length > 0)).toBe(true);
  });

  it('points users to Help under Settings', () => {
    expect(HELP_FAQ[0].answer.toLowerCase()).toContain('sidebar');
    expect(HELP_FAQ[0].answer.toLowerCase()).toContain('settings');
  });
});
