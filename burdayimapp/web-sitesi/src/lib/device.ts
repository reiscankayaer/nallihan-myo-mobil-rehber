/**
 * Cihaz bağlama (istemci tarafı).
 * Tarayıcıda dışa AKTARILAMAYAN bir ECDSA P-256 anahtar çifti üretilir ve IndexedDB'de saklanır.
 * Özel anahtar JavaScript'ten bile okunamaz; sadece imza atmak için kullanılabilir.
 * Anahtar tarayıcıya (cihaza) özeldir, kullanıcıya değil: aynı telefondan iki hesaba girilirse sunucu bunu fark eder.
 */
import { get, set } from "idb-keyval";
import { api } from "./api";

const STORE_KEY = "burdayim-device-key-v1";

export type Device = { id: string; keyId: string; label: string; status: "active" | "pending" | "revoked"; note: string | null };

let keyPairPromise: Promise<CryptoKeyPair | null> | null = null;
const registered = new Map<string, Device>();

function getKeyPair() {
  keyPairPromise ??= (async () => {
    if (!globalThis.crypto?.subtle || !("indexedDB" in globalThis)) return null;
    try {
      let kp = (await get(STORE_KEY)) as CryptoKeyPair | undefined;
      if (!kp) {
        kp = await crypto.subtle.generateKey({ name: "ECDSA", namedCurve: "P-256" }, false, ["sign", "verify"]);
        await set(STORE_KEY, kp);
        // Tarayıcıdan depolamanın silinmemesini iste (özellikle iOS)
        navigator.storage?.persist?.().catch(() => {});
      }
      return kp;
    } catch {
      return null;
    }
  })();
  return keyPairPromise;
}

export function deviceLabel() {
  const ua = navigator.userAgent;
  const os = /iPhone|iPad/.test(ua) ? "iOS" : /Android/.test(ua) ? "Android" : /Windows/.test(ua) ? "Windows" : /Mac/.test(ua) ? "macOS" : /Linux/.test(ua) ? "Linux" : "Bilinmeyen";
  const browser = /Edg\//.test(ua) ? "Edge" : /SamsungBrowser/.test(ua) ? "Samsung Internet" : /CriOS|Chrome\//.test(ua) ? "Chrome" : /FxiOS|Firefox\//.test(ua) ? "Firefox" : /Safari\//.test(ua) ? "Safari" : "Tarayıcı";
  const model = ua.match(/Android [\d.]+; ([^;)]+)/)?.[1];
  return `${os}${model ? " " + model : ""} • ${browser}`;
}

const inflight = new Map<string, Promise<Device | null>>();

/** Cihazı hesaba kaydeder (aynı anda gelen çağrılar tek isteğe indirgenir). */
export function ensureDevice(userId: string): Promise<Device | null> {
  const cached = registered.get(userId);
  if (cached) return Promise.resolve(cached);
  let p = inflight.get(userId);
  if (!p) {
    p = (async () => {
      const kp = await getKeyPair();
      if (!kp) return null;
      const jwk = await crypto.subtle.exportKey("jwk", kp.publicKey);
      const { device } = await api<{ device: Device }>("/api/devices/register", {
        body: { publicKey: { kty: jwk.kty, crv: jwk.crv, x: jwk.x, y: jwk.y }, label: deviceLabel() },
      });
      registered.set(userId, device);
      return device;
    })().finally(() => inflight.delete(userId));
    inflight.set(userId, p);
  }
  return p;
}

function b64url(buf: ArrayBuffer) {
  return btoa(String.fromCharCode(...new Uint8Array(buf))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

/** Okutma isteği için cihaz kanıtı: token'a ve kullanıcıya bağlı imza. */
export async function deviceProof(payload: string, userId: string) {
  try {
    const device = await ensureDevice(userId);
    const kp = await getKeyPair();
    if (!device || !kp) return {};
    const sig = await crypto.subtle.sign({ name: "ECDSA", hash: "SHA-256" }, kp.privateKey, new TextEncoder().encode(`burdayim|${payload}|${userId}`));
    return { deviceKeyId: device.keyId, signature: b64url(sig) };
  } catch {
    return {};
  }
}
