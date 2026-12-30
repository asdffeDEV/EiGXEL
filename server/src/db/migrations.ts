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
];
