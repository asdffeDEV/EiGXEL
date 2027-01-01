/** ห้ามแก้รายการที่ขึ้นเกมจริงแล้ว ให้เพิ่มรายการใหม่ต่อท้าย และห้ามลบข้อมูลผู้เล่น */
export const MIGRATIONS: { id: number; sql: string[] }[] = [
  {
    id: 1,
    sql: [
      `create table accounts (
        id bigserial primary key,
        username text not null,
        username_key text not null unique,
        password_hash text not null,
        banned boolean not null default false,
        muted_until timestamptz,
        created_at timestamptz not null default now()
      )`,
      `create table sessions (
        token_hash text primary key,
        account_id bigint not null references accounts(id) on delete cascade,
        expires_at timestamptz not null
      )`,
      `create index sessions_account_id on sessions(account_id)`,
      `create table characters (
        id bigserial primary key,
        account_id bigint not null unique references accounts(id) on delete cascade,
        zone text not null default 'town',
        x real not null,
        y real not null,
        updated_at timestamptz not null default now()
      )`,
    ],
  },
  {
    id: 2,
    // ทุกคอลัมน์มีค่าเริ่มต้น โค้ดรุ่นก่อนจึงยังทำงานได้หลัง Rollback
    sql: [
      `alter table characters
        add column level integer not null default 1,
        add column xp integer not null default 0,
        add column hp real,
        add column mana real,
        add column save_token bigint not null default 0`,
    ],
  },
  {
    id: 3,
    // ของอยู่แถวเดียวกับทอง จึงเซฟพร้อมกันภายใต้ save_token เสมอ
    sql: [
      `alter table characters
        add column gold integer not null default 0,
        add column potions integer not null default 3,
        add column items jsonb not null default '[]'`,
    ],
  },
  {
    id: 4,
    // null = ยังไม่เลือกอาชีพ โค้ดรุ่นก่อนไม่แตะคอลัมน์นี้
    sql: [`alter table characters add column job text`],
  },
  {
    id: 5,
    // อยู่แถวเดียวกับเลเวล การรีเซ็ตเลเวลกับการได้โบนัสจึงเซฟพร้อมกันเสมอ
    sql: [`alter table characters add column awakens integer not null default 0, add column points jsonb not null default '{}'`],
  },
];
