"use client";

export default function ServerError({ reset }: { reset: () => void }) {
  return <div className="sf-empty" role="alert"><h2>The server catalog is temporarily unavailable.</h2><p>We couldn’t check current offers. Please try again.</p><button type="button" className="sf-button sf-button-primary" onClick={reset}>Try again</button></div>;
}
