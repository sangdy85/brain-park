/**
 * 기능 권한 (지침 12). 단일 isPremium 필드 없이 "기능 코드 단위"로 계산한다.
 * - 무료 기능(features.is_free)은 부모 회원 누구나
 * - 유료 기능은 활성 구독(status ACTIVE, 기간 안)의 상품 기능만
 * - 개발용 부여(DEV_GRANT)·개발 전용 상품은 PRODUCTION 에서 계산에 넣지 않는다 (부여 API 도 PRODUCTION 차단: 이중 방어)
 * - 권한은 언제나 서버에서 계산한다. 클라이언트가 보낸 상품·권한 값은 받지 않는다
 * - 구독이 끝나도 기본 게임·캐릭터·학습 기록·부모가 등록한 문제는 그대로 (삭제 없음). 유료 기능만 막힌다
 */
import type { FeatureCode } from '@brainpark/shared-contracts';
import type { AppContext } from '../../context.ts';

export interface EntitlementView {
  planCode: string;
  subscription: { id: string; planCode: string; endsAt: Date; source: string } | null;
  features: { code: string; allowed: boolean; source: 'FREE' | 'SUBSCRIPTION' | null; usageLimit: number | null }[];
}

export async function computeEntitlements(ctx: AppContext, accountId: string, accountType: string): Promise<EntitlementView> {
  const all = await ctx.db.feature.findMany({ orderBy: { code: 'asc' } });
  if (accountType !== 'PARENT') {
    // 플레이어·관리자는 구독 기능 권한이 없다 (기본 게임은 구독과 무관하게 무료)
    return { planCode: 'NONE', subscription: null, features: all.map((f) => ({ code: f.code, allowed: false, source: null, usageLimit: null })) };
  }
  const now = ctx.now();
  const sub = await ctx.db.subscription.findFirst({
    where: {
      parentAccountId: accountId,
      status: 'ACTIVE',
      startsAt: { lte: now },
      endsAt: { gt: now },
      environment: ctx.config.APP_ENV,
      ...(ctx.config.isProduction ? { source: { not: 'DEV_GRANT' }, plan: { isDevOnly: false } } : {}),
    },
    include: { plan: { include: { features: true } } },
    orderBy: { endsAt: 'desc' },
  });
  const planFeatures = new Map((sub?.plan.features ?? []).map((pf) => [pf.featureCode, pf.usageLimit]));
  return {
    planCode: sub?.plan.code ?? 'FREE',
    subscription: sub ? { id: sub.id, planCode: sub.plan.code, endsAt: sub.endsAt, source: sub.source } : null,
    features: all.map((f) => {
      if (f.isFree) return { code: f.code, allowed: true, source: 'FREE' as const, usageLimit: null };
      if (planFeatures.has(f.code)) return { code: f.code, allowed: true, source: 'SUBSCRIPTION' as const, usageLimit: planFeatures.get(f.code) ?? null };
      return { code: f.code, allowed: false, source: null, usageLimit: null };
    }),
  };
}

/** 유료 기능 API 가 생기면 이 함수로 막는다 (ENTITLEMENT_REQUIRED) */
export async function hasFeature(ctx: AppContext, accountId: string, accountType: string, code: FeatureCode): Promise<boolean> {
  const v = await computeEntitlements(ctx, accountId, accountType);
  return v.features.some((f) => f.code === code && f.allowed);
}
