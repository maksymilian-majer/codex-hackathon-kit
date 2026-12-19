declare namespace Cloudflare {
  interface Env {
    DB?: D1Database;
    ORGANIZER_EMAILS?: string;
    JUDGE_EMAILS?: string;
    BUCKET?: R2Bucket;
  }
}
