/** Copy bằng textarea ẩn + execCommand: đồng bộ, giữ được "user activation" của cú chạm. */
function copyWithTextarea(text: string): boolean {
  const ta = document.createElement('textarea');
  ta.value = text;
  ta.setAttribute('readonly', '');
  ta.style.position = 'fixed';
  ta.style.top = '-1000px';
  ta.style.opacity = '0';
  document.body.appendChild(ta);
  ta.select();
  ta.setSelectionRange(0, text.length);
  let ok = false;
  try {
    ok = document.execCommand('copy');
  } catch {
    ok = false;
  }
  document.body.removeChild(ta);
  return ok;
}

/**
 * Copy văn bản, chạy được cả khi mở app qua IP LAN (không HTTPS) trên điện thoại.
 * Thử cách đồng bộ trước; nếu thất bại mới dùng Clipboard API, có giới hạn thời gian
 * vì một số trình duyệt nhúng để Promise treo mãi khi chờ quyền.
 */
export async function copyText(text: string): Promise<boolean> {
  if (copyWithTextarea(text)) return true;
  if (!navigator.clipboard || !window.isSecureContext) return false;
  try {
    return await Promise.race([
      navigator.clipboard.writeText(text).then(() => true),
      new Promise<boolean>((resolve) => window.setTimeout(() => resolve(false), 1500)),
    ]);
  } catch {
    return false;
  }
}
