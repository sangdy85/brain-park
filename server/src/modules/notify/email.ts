/**
 * 메일 발송 (개발 전용 구현만). 실제 사용자에게 메일을 보내지 않는다.
 * - memory: 테스트용 (프로세스 안 보관함)
 * - file:   로컬 개발용 (EMAIL_FILE_DIR 에 .json 으로 저장, Git 제외)
 * - none:   발송하지 않음 (운영 메일 서비스는 미구현 → 운영 출시 차단 사항)
 * 메일 본문(토큰 포함 링크)은 서버 로그에 남기지 않는다.
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { randomUUID } from 'node:crypto';

export interface MailMessage {
  to: string;
  template: 'EMAIL_VERIFY' | 'EMAIL_ALREADY_REGISTERED' | 'PASSWORD_RESET';
  /** 템플릿 변수 (토큰이 들어갈 수 있음) */
  vars: Record<string, string>;
}

export interface Mailer {
  readonly kind: string;
  send(msg: MailMessage): Promise<void>;
}

export class MemoryMailer implements Mailer {
  readonly kind = 'memory';
  readonly outbox: MailMessage[] = [];
  async send(msg: MailMessage) {
    this.outbox.push(msg);
  }
  lastTo(to: string, template?: MailMessage['template']) {
    return [...this.outbox].reverse().find((m) => m.to === to && (!template || m.template === template));
  }
}

export class FileMailer implements Mailer {
  readonly kind = 'file';
  constructor(private dir: string) {}
  async send(msg: MailMessage) {
    mkdirSync(this.dir, { recursive: true, mode: 0o700 });
    writeFileSync(join(this.dir, `${Date.now()}-${randomUUID()}.json`), JSON.stringify(msg, null, 2), { mode: 0o600 });
  }
}

export class DisabledMailer implements Mailer {
  readonly kind = 'none';
  async send() {
    /* 운영 메일 서비스 미연결: 아무것도 보내지 않는다 */
  }
}

export function createMailer(kind: 'file' | 'memory' | 'none', dir: string): Mailer {
  if (kind === 'memory') return new MemoryMailer();
  if (kind === 'file') return new FileMailer(dir);
  return new DisabledMailer();
}
