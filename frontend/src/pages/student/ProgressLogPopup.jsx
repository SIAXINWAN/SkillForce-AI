import {Button} from '../../components/ui';
import ProgressLogForm from './ProgressLogForm';

export default function ProgressLogPopup({assignmentId, currentProgress = 0, taskStatus = '', isOpen, onClose, onLogCreated}) {
    if (!isOpen) return null;

    return (
        <div style={{
            position: 'fixed',
            top: 0, left: 0, right: 0, bottom: 0,
            background: 'rgba(0,0,0,0.5)',
            zIndex: 1000,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
        }}>
            <div style={{
                background: '#fff',
                borderRadius: 8,
                padding: 24,
                maxWidth: 500,
                width: '90vw',
                maxHeight: '90vh',
                overflowY: 'auto',
            }}>
                <div style={{display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16}}>
                    <h2 style={{margin: 0, fontSize: '1.25em'}}>Add Progress Log</h2>
                    <Button variant="secondary" size="sm" onClick={onClose}>Cancel</Button>
                </div>
                <ProgressLogForm
                    assignmentId={assignmentId}
                    currentProgress={currentProgress}
                    taskStatus={taskStatus}
                    isStudent
                    onLogCreated={(log) => {
                        onLogCreated(log);
                        onClose();
                    }}
                />
            </div>
        </div>
    );
}
