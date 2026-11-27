/**
 * 应用内购买（IAP）封装 — RevenueCat
 *
 * 支持双平台：iOS StoreKit 2 / Android Play Billing
 * 服务端收据校验、权益缓存、恢复购买全部由 RevenueCat 处理。
 *
 * 【重要】RevenueCat 是个人开发者接入 IAP 最省事的方案：
 *   免费额度：月收入 $2,500 以内不收费，超过后 3%~8%。
 *
 * 配置步骤见 docs/上架指南.md 与 docs/RevenueCat配置.md
 */
import { Capacitor } from '@capacitor/core'
import { Preferences } from '@capacitor/preferences'
import {
  Purchases,
  LOG_LEVEL,
  PURCHASES_ERROR_CODE,
  type CustomerInfo,
  type PurchasesPackage,
} from '@revenuecat/purchases-capacitor'

// ============ 在这里填入你自己的 RevenueCat Public API Key ============
// 获取地址：https://app.revenuecat.com → 你的项目 → API Keys → Public API Key
const RC_API_KEY = {
  ios: 'appl_REPLACE_ME',
  android: 'goog_REPLACE_ME',
} as const

/** 权益标识（与 RevenueCat Dashboard 里的 Entitlement ID 一致） */
const ENTITLEMENT = 'pro'
/** 商品 ID（与 App Store Connect / Play Console / RevenueCat 一致） */
export const PRODUCT_ID = 'com.hugh.comeback.pro'
/** 演示解锁本地存储 key */
const DEMO_KEY = '{{SECRET_2z6hxeqb}}'
const USER_KEY = '{{SECRET_lnv4add9}}'

let ready: Promise<boolean> | null = null
let listenerRegistered = false

function isConfigured(): boolean {
  const platform = Capacitor.getPlatform()
  const key = platform === 'ios' ? RC_API_KEY.ios : RC_API_KEY.android
  return Capacitor.isNativePlatform() && !key.includes('REPLACE_ME')
}

function isProFromCustomerInfo(info: CustomerInfo): boolean {
  return Boolean(info.entitlements.active[ENTITLEMENT])
}

/** 初始化 RevenueCat。返回 true 表示真实支付可用，false 表示降级为演示模式。 */
export function initBilling(): Promise<boolean> {
  if (ready) return ready
  ready = (async () => {
    if (!isConfigured()) {
      console.info('[billing] 未配置 RevenueCat API Key，使用演示解锁模式')
      return false
    }
    try {
      const platform = Capacitor.getPlatform() as 'ios' | 'android'
      const { value } = await Preferences.get({ key: USER_KEY })
      const appUserID =
        value ||
        (typeof crypto !== 'undefined' && crypto.randomUUID
          ? crypto.randomUUID()
          : `u_${Date.now()}_${Math.random().toString(36).slice(2)}`)
      if (!value) await Preferences.set({ key: USER_KEY, value: appUserID })

      await Purchases.setLogLevel({ level: LOG_LEVEL.WARN })
      await Purchases.configure({
        apiKey: platform === 'ios' ? RC_API_KEY.ios : RC_API_KEY.android,
        appUserID,
      })
      console.info('[billing] RevenueCat 初始化成功')
      return true
    } catch (error) {
      console.warn('[billing] 初始化失败，降级演示模式', error)
      return false
    }
  })()
  return ready
}

/** 是否处于真实支付模式 */
export async function isRealBilling(): Promise<boolean> {
  return initBilling()
}

/** 获取当前 Pro 状态 */
export async function isProUnlocked(): Promise<boolean> {
  const real = await initBilling()
  if (!real) {
    const { value } = await Preferences.get({ key: DEMO_KEY })
    return value === '1'
  }
  try {
    const { customerInfo } = await Purchases.getCustomerInfo()
    return isProFromCustomerInfo(customerInfo)
  } catch (error) {
    console.warn('[billing] 读取权益失败', error)
    return false
  }
}

/** 获取商品信息（价格等） */
export async function getProductInfo(): Promise<{ priceString: string; title: string } | null> {
  const real = await initBilling()
  if (!real) return { priceString: '¥6', title: 'Pro 解锁' }
  try {
    const { current } = await Purchases.getOfferings()
    const pkg =
      current?.lifetime ||
      current?.availablePackages?.find(
        (p) => p.product.identifier === PRODUCT_ID
      )
    if (!pkg) return null
    return { priceString: pkg.product.priceString, title: pkg.product.title }
  } catch {
    return null
  }
}

export type PurchaseResult =
  | { ok: true; pro: boolean }
  | { ok: false; cancelled: boolean; message: string }

/** 购买 Pro。用户取消返回 ok:false + cancelled:true。 */
export async function purchasePro(): Promise<PurchaseResult> {
  const real = await initBilling()
  if (!real) {
    // 演示模式：本地解锁，供上架前真机测试完整流程
    await Preferences.set({ key: DEMO_KEY, value: '1' })
    return { ok: true, pro: true }
  }
  try {
    const { current } = await Purchases.getOfferings()
    const pkg: PurchasesPackage | undefined =
      current?.lifetime ||
      current?.availablePackages?.find(
        (p) => p.product.identifier === PRODUCT_ID
      )
    if (!pkg) {
      return {
        ok: false,
        cancelled: false,
        message: '商品未配置。请检查 RevenueCat Dashboard 的 Offering 设置。',
      }
    }
    const { customerInfo } = await Purchases.purchasePackage({ aPackage: pkg })
    return { ok: true, pro: isProFromCustomerInfo(customerInfo) }
  } catch (error: unknown) {
    const code = (error as { code?: string })?.code
    if (code === PURCHASES_ERROR_CODE.PURCHASE_CANCELLED_ERROR) {
      return { ok: false, cancelled: true, message: '已取消购买' }
    }
    if (code === PURCHASES_ERROR_CODE.PAYMENT_PENDING_ERROR) {
      return { ok: false, cancelled: false, message: '付款待确认，请稍后查看' }
    }
    if (
      code === PURCHASES_ERROR_CODE.NETWORK_ERROR ||
      code === PURCHASES_ERROR_CODE.STORE_PROBLEM_ERROR
    ) {
      return { ok: false, cancelled: false, message: '商店暂不可用，请稍后重试' }
    }
    const message =
      error instanceof Error ? error.message : '购买失败，请稍后重试'
    return { ok: false, cancelled: false, message }
  }
}

/** 恢复购买（换机/重装后恢复） */
export async function restorePurchases(): Promise<{
  ok: boolean
  pro: boolean
  message: string
}> {
  const real = await initBilling()
  if (!real) {
    const { value } = await Preferences.get({ key: DEMO_KEY })
    return { ok: true, pro: value === '1', message: '演示模式无需恢复' }
  }
  try {
    const { customerInfo } = await Purchases.restorePurchases()
    const pro = isProFromCustomerInfo(customerInfo)
    return {
      ok: true,
      pro,
      message: pro ? '已恢复 Pro 权益' : '没有找到可恢复的购买记录',
    }
  } catch (error) {
    return {
      ok: false,
      pro: false,
      message: error instanceof Error ? error.message : '恢复失败',
    }
  }
}

/** 监听购买状态变化（如在其他设备购买、退款等） */
export async function listenToPurchaseUpdates(
  callback: (pro: boolean) => void
): Promise<void> {
  const real = await initBilling()
  if (!real || listenerRegistered) return
  try {
    await Purchases.addCustomerInfoUpdateListener((info: CustomerInfo) => {
      callback(isProFromCustomerInfo(info))
    })
    listenerRegistered = true
  } catch {
    // 监听失败不影响主流程
  }
}

/** 演示模式：重置 Pro 状态（仅用于测试） */
export async function resetDemoPro(): Promise<void> {
  await Preferences.remove({ key: DEMO_KEY })
}
