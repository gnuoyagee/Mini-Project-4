import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { API_URL } from "../api/books";

const MAX_LENGTH = 500;

export default function BookComments({ bookId }) {
  const bookPath = `/books/${encodeURIComponent(bookId)}`;
  const endpoint = `${API_URL}/${encodeURIComponent(bookId)}/comments`;
  const [token, setToken] = useState(() => localStorage.getItem("accessToken"));
  const [comments, setComments] = useState([]);
  const [content, setContent] = useState("");
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState("");

  useEffect(() => {
    const controller = new AbortController();

    async function loadComments() {
      try {
        const response = await fetch(endpoint, { signal: controller.signal });
        if (response.status === 405 || response.status === 501) {
          throw new Error("이전 댓글을 불러올 수 없습니다.");
        }
        if (!response.ok) {
          throw new Error("댓글 목록을 불러오지 못했습니다.");
        }
        const loaded = await response.json();
        if (!Array.isArray(loaded)) {
          throw new Error("댓글 목록을 불러오지 못했습니다.");
        }
        if (!controller.signal.aborted) {
          setComments((current) => [
            ...current,
            ...loaded.filter((comment) => !current.some((item) => item.id === comment.id)),
          ]);
        }
      } catch (error) {
        if (!controller.signal.aborted) {
          setLoadError(error.message);
        }
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    }

    loadComments();
    return () => controller.abort();
  }, [endpoint]);

  async function handleSubmit(event) {
    event.preventDefault();
    if (!token || submitting) return;

    const message = content.trim();
    if (!message || content.length > MAX_LENGTH) {
      setSubmitError("댓글을 1~500자로 입력해 주세요.");
      return;
    }

    setSubmitting(true);
    setSubmitError("");
    try {
      const response = await fetch(endpoint, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ content: message }),
      });
      if (response.status === 401) {
        if (localStorage.getItem("accessToken") === token) {
          localStorage.removeItem("accessToken");
        }
        setToken(null);
        throw new Error("댓글을 작성하려면 다시 로그인해 주세요.");
      }
      if (!response.ok) {
        const error = await response.json().catch(() => null);
        throw new Error(error?.errors?.content || error?.message || "댓글을 등록하지 못했습니다.");
      }
      const saved = await response.json();
      setComments((current) => [saved, ...current.filter((comment) => comment.id !== saved.id)]);
      setContent("");
    } catch (error) {
      setSubmitError(error.message || "댓글을 등록하지 못했습니다.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <section className="card card-outline shadow-sm mt-4" aria-labelledby="comments-title">
      <div className="card-body p-4">
        <h2 id="comments-title" className="h5 mb-3">댓글</h2>

        {token ? (
          <form onSubmit={handleSubmit} className="mb-4">
            <label htmlFor="comment-content" className="form-label">댓글 내용</label>
            <textarea
              id="comment-content"
              className="form-control"
              rows={3}
              maxLength={MAX_LENGTH}
              value={content}
              onChange={(event) => setContent(event.target.value)}
              aria-describedby="comment-length"
              disabled={submitting}
              required
            />
            <div className="d-flex align-items-center justify-content-between gap-2 mt-2">
              <span id="comment-length" className="small text-body-secondary">
                {content.length} / {MAX_LENGTH}
              </span>
              <button type="submit" className="btn btn-primary" disabled={submitting || !content.trim()}>
                {submitting ? "등록 중…" : "댓글 등록"}
              </button>
            </div>
          </form>
        ) : (
          <p>
            <Link to="/auth/login" state={{ returnTo: bookPath }}>로그인</Link>하면 댓글을 작성할 수 있습니다.
          </p>
        )}

        {submitError && <p className="alert alert-danger" role="alert">{submitError}</p>}
        {loading && <p role="status" className="text-body-secondary">댓글을 불러오는 중입니다.</p>}
        {loadError && <p className="small text-body-secondary" role="status">{loadError}</p>}
        {!loading && !loadError && comments.length === 0 && (
          <p className="text-body-secondary mb-0">아직 댓글이 없습니다.</p>
        )}
        {comments.length > 0 && (
          <ul className="list-group list-group-flush">
            {comments.map((comment) => (
              <li key={comment.id} className="list-group-item px-0">
                <div className="d-flex flex-wrap justify-content-between gap-2">
                  <strong>{comment.writer.nickname}</strong>
                  {comment.createdAt && (
                    <time className="small text-body-secondary" dateTime={comment.createdAt}>
                      {new Date(comment.createdAt).toLocaleString("ko-KR")}
                    </time>
                  )}
                </div>
                <p className="mt-1 mb-0" style={{ whiteSpace: "pre-wrap", overflowWrap: "anywhere" }}>
                  {comment.content}
                </p>
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  );
}
