export default function StarRating({ rating, size = 20, readOnly = true }) {
    const stars = [];
    for (let i = 1; i <= 5; i++) {
        stars.push(i <= rating);
    }

    return (
        <div style={{ display: 'flex', gap: 4, alignItems: 'center' }}>
            {stars.map((filled, i) => (
                <svg
                    key={i}
                    width={size}
                    height={size}
                    viewBox="0 0 24 24"
                    fill={filled ? '#FFD700' : '#ddd'}
                    stroke={filled ? '#FFD700' : '#ddd'}
                    strokeWidth="2"
                    style={{ display: 'block' }}
                >
                    <polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2" />
                </svg>
            ))}
            <span style={{ marginLeft: 6, fontSize: '0.9em', color: '#666' }}>{rating}</span>
        </div>
    );
}