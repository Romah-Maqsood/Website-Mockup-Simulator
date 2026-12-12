import { describe, expect, it } from 'vitest';
import { normalizeUrl } from './normalizeUrl';

const APP = 'http://localhost:5173';

function ok(input: string) {
  const result = normalizeUrl(input, APP);
  if (!result.ok) throw new Error(`Expected success for "${input}": ${result.reason}`);
  return result;
}

function fail(input: string) {
  const result = normalizeUrl(input, APP);
  if (result.ok) throw new Error(`Expected failure for "${input}"`);
  return result.reason;
}

describe('normalizeUrl', () => {
  it('adds https:// to bare domains', () => {
    expect(ok('example.com').url).toBe('https://example.com/');
    expect(ok('  www.example.com/pricing  ').url).toBe('https://www.example.com/pricing');
  });

  it('uses http:// for local development servers', () => {
    expect(ok('localhost:3000').url).toBe('http://localhost:3000/');
    expect(ok('127.0.0.1:8080/app').url).toBe('http://127.0.0.1:8080/app');
  });

  it('treats a domain with a port as a domain, not a scheme', () => {
    expect(ok('example.com:8443').url).toBe('https://example.com:8443/');
  });

  it('keeps explicit http and https', () => {
    expect(ok('http://example.com').url).toBe('http://example.com/');
    expect(ok('https://example.com/a?b=1#c').url).toBe('https://example.com/a?b=1#c');
  });

  it('derives a readable name', () => {
    expect(ok('https://www.example.co.uk/page').name).toBe('example.co.uk');
  });

  it('rejects empty input', () => {
    expect(fail('   ')).toMatch(/Enter a website address/);
  });

  it('rejects dangerous or unsupported schemes', () => {
    expect(fail('javascript:alert(1)')).toMatch(/Only http/);
    expect(fail('file:///C:/site/index.html')).toMatch(/Only http/);
    expect(fail('data:text/html,hi')).toMatch(/Only http/);
  });

  it('rejects incomplete domains', () => {
    expect(fail('example')).toMatch(/full domain/);
  });

  it('rejects malformed addresses', () => {
    expect(fail('http://')).toMatch(/doesn’t look like a web address/);
  });

  it('rejects the simulator’s own origin', () => {
    expect(fail('localhost:5173')).toMatch(/simulator itself/);
  });
});
