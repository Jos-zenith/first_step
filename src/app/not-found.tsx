import Link from "next/link";

export default function NotFound() {
  return (
    <div className="page">
      <div className="page-head">
        <h1>This page does not exist</h1>
        <p className="lede">The address may be mistyped. Your saved answers are not affected.</p>
      </div>
      <div className="actions">
        <Link className="btn btn-primary" href="/">
          Go to the start
        </Link>
      </div>
    </div>
  );
}
