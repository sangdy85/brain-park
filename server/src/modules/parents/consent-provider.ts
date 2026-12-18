/**
 * 법정대리인(보호자) 확인 수단 (지침 9.3·14.2)
 * - 이번 단계에는 Mock 만 있다. Mock 은 LOCAL·TEST·STAGING 에서만 동작하고, PRODUCTION 에서는
 *   ① 설정 검증(config/env.ts)이 서버 시작을 거부하고 ② 여기서도 한 번 더 거부한다.
 * - 이메일 인증만으로 보호자 확인을 끝내지 않는다. 실제 확인 수단(휴대폰 본인확인 등)과 동의 문서는
 *   운영 출시 전 별도 승인·법률 검토 대상 (운영 출시 차단 사항).
 */
export interface ConsentVerification {
  ok: boolean;
  method: string;
  reference: string | null;
  isMock: boolean;
}

export interface ConsentVerifier {
  readonly name: string;
  verify(input: { method: string; token: string; parentAccountId: string; playerAccountId: string }): Promise<ConsentVerification>;
}

/** 개발·테스트 전용: token 'mock-approve' → 확인 성공, 그 밖의 값 → 실패 */
export class MockConsentVerifier implements ConsentVerifier {
  readonly name = 'mock';
  constructor(private appEnv: string) {}
  async verify(input: { method: string; token: string }): Promise<ConsentVerification> {
    if (this.appEnv === 'PRODUCTION') throw new Error('Mock consent verifier must never run in PRODUCTION');
    const ok = input.method === 'MOCK' && input.token === 'mock-approve';
    return { ok, method: 'MOCK', reference: ok ? `mock-${Date.now()}` : null, isMock: true };
  }
}

/** 확인 수단 미연결: 언제나 실패 (보호자 동의 완료 불가) */
export class UnavailableConsentVerifier implements ConsentVerifier {
  readonly name = 'none';
  async verify(input: { method: string }): Promise<ConsentVerification> {
    return { ok: false, method: input.method, reference: null, isMock: false };
  }
}

export function createConsentVerifier(kind: 'mock' | 'none', appEnv: string): ConsentVerifier {
  if (kind === 'mock') {
    if (appEnv === 'PRODUCTION') throw new Error('Mock consent verifier is not allowed in PRODUCTION');
    return new MockConsentVerifier(appEnv);
  }
  return new UnavailableConsentVerifier();
}
