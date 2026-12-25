import Link from "next/link";

export function StageFooter({
  next,
  back,
}: {
  next: { href: string; label: string };
  back?: { href: string; label: string };
}) {
  return (
    <div className="actions actions-split">
      {back ? (
        <Link className="btn btn-quiet" href={back.href}>
          {back.label}
        </Link>
      ) : (
        <span />
      )}
      <Link className="btn btn-primary" href={next.href}>
        {next.label}
      </Link>
    </div>
  );
}
