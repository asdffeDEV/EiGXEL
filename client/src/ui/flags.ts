/** ค่าเปิด/ปิดที่จำไว้ในเบราว์เซอร์นี้ */
export function loadFlag(key: string, normal: boolean): boolean {
  try {
    const saved = localStorage.getItem(key);
    return saved === null ? normal : saved === "1";
  } catch {
    return normal; // เบราว์เซอร์ปิดการเก็บข้อมูล
  }
}

export function saveFlag(key: string, value: boolean): void {
  try {
    localStorage.setItem(key, value ? "1" : "0");
  } catch {
    // จำไม่ได้ก็ยังใช้ค่านี้ในรอบนี้
  }
}
