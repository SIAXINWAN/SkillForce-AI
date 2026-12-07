import { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import client from '../../api/client';
import { CreativeLoader, Badge, Card } from '../../components/ui';
import { parseApiError } from '../../utils/apiError';
import { formatDate } from '../../utils/format';
import './VerifyPage.css';

export default function VerifyPage() {
    const { hash } = useParams();
    const [badge, setBadge] = useState(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');
    const [copyStatus, setCopyStatus] = useState('');

    useEffect(() => {
        let isMounted = true;
        const loadBadge = async () => {
            try {
                const res = await client.get(`/badges/${hash}/verify`);
                if (isMounted) {
                    setBadge(res.data.data);
                    setError('');
                }
            } catch (err) {
                if (isMounted) setError(parseApiError(err).message);
            } finally {
                if (isMounted) setLoading(false);
            }
        };
        loadBadge();
        return () => { isMounted = false; };
    }, [hash]);

    const copyVerificationCode = async () => {
        setCopyStatus('');
        try {
            if (!navigator.clipboard?.writeText) {
                throw new Error('Clipboard access is unavailable.');
            }
            await navigator.clipboard.writeText(hash);
            setCopyStatus('Verification code copied to clipboard.');
        } catch {
            setCopyStatus('Copy failed. Select the code and copy it manually.');
        }
    };

    if (loading) {
        return <CreativeLoader fullScreen message="Verifying credential..." />;
    }

    if (error) {
        return <div className="verify-message-page"><div className="empty-state">{error}</div></div>;
    }

    if (!badge) {
        return <div className="verify-message-page"><div className="empty-state">Credential not found.</div></div>;
    }

    const issuerName = badge.company?.name || 'the issuing organization';
    const resultVariant = badge.status === 'valid'
        ? 'success'
        : badge.status === 'revoked'
            ? 'revoked'
            : 'unknown';

    return (
        <main className="public-verification-page">
            <header className="verify-brand">
                <img
                    className="verify-brand-logo"
                    src="/talentry-logo-cropped.png"
                    alt="Talentry"
                />
                <p>Official Credential Verification</p>
            </header>

            <Card className="verify-card">
                <div className="verify-card-heading">
                    <h1>{badge.title}</h1>
                    <Badge status={badge.type} size="md" />
                </div>

                <section className={`verify-result verify-result--${resultVariant}`} role="status" aria-live="polite">
                    <span className="verify-result-icon" aria-hidden="true">
                        {badge.status === 'valid' ? '✓' : badge.status === 'revoked' ? '!' : '?'}
                    </span>
                    <div>
                        <h2>
                            {badge.status === 'valid'
                                ? 'Verified Credential — Active & Valid'
                                : badge.status === 'revoked'
                                    ? 'Credential Revoked — No Longer Valid'
                                    : 'Verification Status Unavailable'}
                        </h2>
                        <p>
                            {badge.status === 'valid'
                                ? `Officially issued and verified by ${issuerName}.`
                                : badge.status === 'revoked'
                                    ? `This credential was issued by ${issuerName}${badge.revoked_at ? ` and revoked on ${formatDate(badge.revoked_at)}` : ' but is no longer valid'}.`
                                    : `A credential record was found, but its current status could not be confirmed. Contact ${issuerName}.`}
                        </p>
                    </div>
                </section>

                <div className="verify-content-grid">
                    <div className="verify-details">
                        <dl className="verify-metadata-grid">
                            <div className="verify-metadata-item verify-metadata-item--holder">
                                <dt>Holder</dt>
                                <dd>{badge.student?.name || 'Not provided'}</dd>
                            </div>
                            <div className="verify-metadata-item">
                                <dt>Issuer</dt>
                                <dd>{badge.company?.name || 'Not provided'}</dd>
                            </div>
                            <div className="verify-metadata-item">
                                <dt>Issued At</dt>
                                <dd>{formatDate(badge.issued_at)}</dd>
                            </div>
                            <div className="verify-metadata-item">
                                <dt>Status</dt>
                                <dd><Badge status={badge.status || 'unknown'} /></dd>
                            </div>
                        </dl>

                        <section className="verify-description">
                            <h2>Description</h2>
                            <p>{badge.description || 'No description provided.'}</p>
                        </section>

                        <section className="verify-code-section">
                            <h2>Verification Code</h2>
                            <div className="verify-code-control">
                                <textarea
                                    className="verify-code-input"
                                    aria-label="Verification code"
                                    readOnly
                                    value={hash || ''}
                                    rows={2}
                                    wrap="soft"
                                    onFocus={(event) => event.target.select()}
                                />
                                <button
                                    className="verify-copy-button"
                                    type="button"
                                    onClick={copyVerificationCode}
                                >
                                    {copyStatus.startsWith('Verification code copied') ? 'Copied' : 'Copy'}
                                </button>
                            </div>
                            {copyStatus && <p className="verify-copy-status" role="status">{copyStatus}</p>}
                        </section>
                    </div>

                    <aside className="verify-artifact" aria-label="Credential preview">
                        {badge.file_url && badge.file_type === 'image' ? (
                            <img
                                src={badge.file_url}
                                alt={`${badge.title} credential`}
                                className="verify-artifact-image"
                            />
                        ) : badge.file_url && badge.file_type === 'pdf' ? (
                            <div className="verify-artifact-placeholder">
                                <span className="verify-artifact-file-icon" aria-hidden="true">PDF</span>
                                <span>PDF Certificate</span>
                            </div>
                        ) : (
                            <div className="verify-artifact-placeholder">
                                <span>No certificate preview available</span>
                            </div>
                        )}
                    </aside>
                </div>

                <footer className="verify-footer">
                    Talentry provides this verification page using credential information supplied by the issuer.
                </footer>
            </Card>
        </main>
    );
}
