import mysql, {
  type Pool,
  type PoolConnection,
  type ResultSetHeader,
  type RowDataPacket,
} from "mysql2/promise";

/**
 * Pool kết nối MySQL dùng chung cho toàn app.
 *
 * Hai tuỳ chọn dưới đây quyết định tính đúng đắn của streak, đừng bỏ:
 *   timezone: "Z"        -> driver hiểu mọi DATETIME/TIMESTAMP là UTC, khớp với
 *                           quy ước "mọi mốc thời gian lưu ở UTC" của schema.
 *   dateStrings: ["DATE"]-> cột DATE (last_activity_date, streak_start_date) trả
 *                           về nguyên chuỗi "YYYY-MM-DD". Nếu để driver tự đổi
 *                           sang Date của JS, nó gắn 00:00 giờ máy chủ và ngày
 *                           có thể lùi một đơn vị -> streak tính sai.
 */
function createPool(): Pool {
  return mysql.createPool({
    host: process.env.DB_HOST ?? "127.0.0.1",
    port: Number(process.env.DB_PORT ?? 3306),
    user: process.env.DB_USER ?? "root",
    password: process.env.DB_PASSWORD ?? "",
    database: process.env.DB_NAME ?? "hoctienganh",
    charset: "utf8mb4_0900_ai_ci",
    timezone: "Z",
    dateStrings: ["DATE"],
    waitForConnections: true,
    connectionLimit: Number(process.env.DB_POOL_SIZE ?? 10),
    queueLimit: 0,
    enableKeepAlive: true,
  });
}

// Next.js dev server nạp lại module mỗi lần sửa file. Không cache pool ở global
// thì mỗi lần hot-reload lại mở thêm 10 kết nối cho tới khi MySQL từ chối.
const globalForDb = globalThis as unknown as { __htPool?: Pool };
export const pool: Pool = globalForDb.__htPool ?? createPool();
if (process.env.NODE_ENV !== "production") globalForDb.__htPool = pool;

export type Row = RowDataPacket;

/** SELECT trả về nhiều hàng. */
export async function query<T extends Row>(
  sql: string,
  params: unknown[] = [],
): Promise<T[]> {
  const [rows] = await pool.query<T[]>(sql, params);
  return rows;
}

/** SELECT trả về 1 hàng hoặc null. Nhớ tự thêm LIMIT 1 trong câu lệnh. */
export async function queryOne<T extends Row>(
  sql: string,
  params: unknown[] = [],
): Promise<T | null> {
  const rows = await query<T>(sql, params);
  return rows[0] ?? null;
}

/** INSERT/UPDATE/DELETE. Trả về affectedRows, insertId... */
export async function execute(
  sql: string,
  params: unknown[] = [],
): Promise<ResultSetHeader> {
  const [result] = await pool.query<ResultSetHeader>(sql, params);
  return result;
}

/** Mượn đúng MỘT kết nối cho nhiều câu lệnh liên quan nhau. */
export async function withConnection<T>(
  fn: (conn: PoolConnection) => Promise<T>,
): Promise<T> {
  const conn = await pool.getConnection();
  try {
    return await fn(conn);
  } finally {
    conn.release();
  }
}

/** Bọc một khối lệnh trong transaction, tự rollback khi có lỗi. */
export async function transaction<T>(
  fn: (conn: PoolConnection) => Promise<T>,
): Promise<T> {
  return withConnection(async (conn) => {
    await conn.beginTransaction();
    try {
      const result = await fn(conn);
      await conn.commit();
      return result;
    } catch (error) {
      await conn.rollback();
      throw error;
    }
  });
}

/** Các stored procedure được phép gọi — chặn việc ghép tên động vào SQL. */
export type ProcedureName =
  | "sp_sync_hearts"
  | "sp_lose_heart"
  | "sp_complete_lesson"
  | "sp_nightly_cleanup"
  | "sp_refresh_exercise_stats";

/**
 * Gọi stored procedure và đọc các tham số OUT.
 *
 * Tham số OUT của MySQL đi qua biến phiên (@ten), mà biến phiên gắn với MỘT kết
 * nối cụ thể. Nếu gọi CALL rồi SELECT @out bằng hai lệnh riêng trên pool, hai
 * lệnh đó có thể rơi vào hai kết nối khác nhau và SELECT sẽ trả về NULL.
 * Vì vậy cả hai bước phải nằm trong cùng withConnection().
 */
export async function callProcedure<T extends Record<string, unknown>>(
  name: ProcedureName,
  inParams: unknown[] = [],
  outParams: string[] = [],
  conn?: PoolConnection,
): Promise<T> {
  const run = async (c: PoolConnection): Promise<T> => {
    const placeholders = [
      ...inParams.map(() => "?"),
      ...outParams.map((v) => `@${v}`),
    ].join(", ");

    await c.query(`CALL ${name}(${placeholders})`, inParams);

    if (outParams.length === 0) return {} as T;

    const selectList = outParams.map((v) => `@${v} AS \`${v}\``).join(", ");
    const [rows] = await c.query<Row[]>(`SELECT ${selectList}`);
    return (rows[0] ?? {}) as T;
  };

  return conn ? run(conn) : withConnection(run);
}
