import {useCallback, useEffect, useState} from 'react';
import {useNavigate} from 'react-router-dom';
import client from '../../api/client';
import {parseApiError} from '../../utils/apiError';
import {Alert, Badge, Card, Input, PageHeader, Select} from '../../components/ui';

const STATUS_FILTER = [
    {value: '', label: 'All statuses'},
    {value: 'active', label: 'Active'},
    {value: 'inactive', label: 'Inactive'},
];

const AVAILABILITY_FILTER = [
    {value: '', label: 'All availability'},
    {value: 'available', label: 'Available'},
    {value: 'busy', label: 'Busy'},
    {value: 'unavailable', label: 'Unavailable'},
];

export default function WorkerListPage() {
    const navigate = useNavigate();
    const [workers, setWorkers] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');
    const [searchText, setSearchText] = useState('');
    const [statusFilter, setStatusFilter] = useState('');
    const [availabilityFilter, setAvailabilityFilter] = useState('');

    const load = useCallback(async () => {
        try {
            const res = await client.get('/company/workers', {
                params: {page: 1, search: searchText, status: statusFilter, availability: availabilityFilter},
            });
            setWorkers(res.data.data.items || []);
            setError('');
        } catch (err) {
            setError(parseApiError(err).message);
        } finally {
            setLoading(false);
        }
    }, [searchText, statusFilter, availabilityFilter]);

    useEffect(() => {
        // eslint-disable-next-line react-hooks/set-state-in-effect
        load();
    }, [load]);

    return (
        <>
            <PageHeader title="Workers"/>
            <Alert>{error}</Alert>

            <Card>
                <div style={{display: 'flex', gap: 12, flexWrap: 'wrap', marginBottom: 16}}>
                    <Input name="search" placeholder="Search by student name" value={searchText}
                           onChange={(e) => setSearchText(e.target.value)}
                           style={{flex: 1, minWidth: 200}}/>
                    <Select name="status" value={statusFilter}
                            options={STATUS_FILTER}
                            onChange={(e) => setStatusFilter(e.target.value)}
                            style={{flex: 1, minWidth: 150}}/>
                    <Select name="availability" value={availabilityFilter}
                            options={AVAILABILITY_FILTER}
                            onChange={(e) => setAvailabilityFilter(e.target.value)}
                            style={{flex: 1, minWidth: 150}}/>
                </div>

                {loading ? (
                    <div className="empty-state">Loading...</div>
                ) : (
                    <table style={{width: '100%', borderCollapse: 'collapse'}}>
                        <thead>
                        <tr>
                            <th style={{textAlign: 'left', padding: 8, borderBottom: '1px solid #ddd'}}>ID</th>
                            <th style={{textAlign: 'left', padding: 8, borderBottom: '1px solid #ddd'}}>Student Name</th>
                            <th style={{textAlign: 'left', padding: 8, borderBottom: '1px solid #ddd'}}>Status</th>
                            <th style={{textAlign: 'left', padding: 8, borderBottom: '1px solid #ddd'}}>Availability</th>
                        </tr>
                        </thead>
                        <tbody>
                        {workers.map((w) => (
                            <tr key={w.id}
                                style={{cursor: 'pointer'}}
                                onClick={() => navigate(`/company/workers/${w.id}`)}
                            >
                                <td style={{padding: 8, borderBottom: '1px solid #ddd'}}>{w.id}</td>
                                <td style={{padding: 8, borderBottom: '1px solid #ddd'}}>{w.student?.name ?? '-'}</td>
                                <td style={{padding: 8, borderBottom: '1px solid #ddd'}}><Badge status={w.status ?? 'unknown'}/></td>
                                <td style={{padding: 8, borderBottom: '1px solid #ddd'}}><Badge status={w.availability ?? 'unknown'}/></td>
                            </tr>
                        ))}
                        </tbody>
                    </table>
                )}
            </Card>
        </>
    );
}
