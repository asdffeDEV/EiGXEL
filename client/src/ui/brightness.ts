const KEY = "brightness";
const NORMAL = 50;

/** ความสว่าง 0-100 ที่จำไว้ในเบราว์เซอร์นี้ */
export function loadBrightness(): number {
  try {
    const saved = localStorage.getItem(KEY);
    const value = saved ? Number(saved) : NaN;
    return value >= 0 && value <= 100 ? value : NORMAL;
  } catch {
    return NORMAL; // เบราว์เซอร์ปิดการเก็บข้อมูล
  }
}

export function saveBrightness(value: number): void {
  try {
    localStorage.setItem(KEY, String(value));
  } catch {
    // จำไม่ได้ก็ยังใช้ค่าที่ปรับในรอบนี้
  }
}
