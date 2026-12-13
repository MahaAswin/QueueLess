import React, { useEffect, useState } from 'react';
import { Plus, Trash2, Edit3, Power, Clock, AlertCircle } from 'lucide-react';
import { DEMO_STATE_EVENT, demoService, type DemoPickupSlot } from '../demoService';
import { Button } from '../../components/ui/Button';
import { Badge } from '../../components/ui/Badge';
import { useAlert } from '../../context/AlertContext';

export const DemoMerchantSlotsPage: React.FC = () => {
  const { showConfirm } = useAlert();
  const [slots, setSlots] = useState<DemoPickupSlot[]>(() => demoService.getPickupSlots());
  const [date, setDate] = useState(() => demoService.getPickupSlots()[0]?.date || new Date().toISOString().slice(0, 10));
  const [startTime, setStartTime] = useState('17:00');
  const [endTime, setEndTime] = useState('17:30');
  const [maxCapacity, setMaxCapacity] = useState(5);
  const [editingSlot, setEditingSlot] = useState<DemoPickupSlot | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  useEffect(() => {
    const sync = () => setSlots(demoService.getPickupSlots());
    window.addEventListener(DEMO_STATE_EVENT, sync);
    return () => window.removeEventListener(DEMO_STATE_EVENT, sync);
  }, []);

  const showSuccess = (msg: string) => {
    setSuccessMsg(msg);
    setErrorMsg(null);
    window.setTimeout(() => setSuccessMsg(null), 3500);
  };

  const handleSubmitSlot = (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    try {
      if (editingSlot) {
        demoService.updatePickupSlot(editingSlot.id, {
          date,
          startTime,
          endTime,
          maxCapacity: Number(maxCapacity),
        });
        setEditingSlot(null);
        showSuccess('Pickup slot updated — Customer Checkout now reflects the changes.');
      } else {
        demoService.createPickupSlot({
          date,
          startTime,
          endTime,
          maxCapacity: Number(maxCapacity),
        });
        showSuccess('New pickup slot created — immediately bookable in Customer Demo.');
      }
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to save pickup slot.');
    }
  };

  const startEdit = (slot: DemoPickupSlot) => {
    setEditingSlot(slot);
    setDate(slot.date);
    setStartTime(slot.startTime);
    setEndTime(slot.endTime);
    setMaxCapacity(slot.maxCapacity);
    setErrorMsg(null);
  };

  const handleToggleEnabled = (slot: DemoPickupSlot) => {
    try {
      demoService.updatePickupSlot(slot.id, { enabled: !slot.enabled });
      showSuccess(`Slot ${slot.label} ${!slot.enabled ? 'enabled' : 'disabled'}.`);
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to update slot.');
    }
  };

  const handleDelete = (slot: DemoPickupSlot) => {
    if (slot.bookedCount > 0) {
      setErrorMsg(`Cannot delete "${slot.label}" because it has ${slot.bookedCount} active booking(s). Disable it instead.`);
      return;
    }
    showConfirm({
      type: 'warning',
      title: 'Delete Pickup Slot?',
      message: `Remove the "${slot.label}" pickup window from the Demo Shop?`,
      confirmLabel: 'Delete Slot',
      cancelLabel: 'Cancel',
      onConfirm: () => {
        try {
          demoService.deletePickupSlot(slot.id);
          showSuccess(`Deleted pickup slot "${slot.label}".`);
        } catch (err: unknown) {
          setErrorMsg(err instanceof Error ? err.message : 'Failed to delete slot.');
        }
      },
    });
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 22 }}>
      <div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
          <h1 style={{ fontSize: 24, fontWeight: 800, margin: 0 }}>Pickup Time-Slot Management</h1>
          <Badge variant="warning">DEMO SLOTS</Badge>
        </div>
        <p style={{ fontSize: 13.5, color: 'var(--color-text-muted)', margin: '4px 0 0' }}>
          Create, edit, enable/disable, or delete pickup windows. Changes reflect immediately in Customer Demo checkout.
        </p>
      </div>

      {errorMsg && (
        <div
          style={{
            padding: '12px 16px',
            borderRadius: 12,
            backgroundColor: 'var(--color-error-bg)',
            border: '1px solid var(--color-error-border)',
            color: 'var(--color-error)',
            display: 'flex',
            alignItems: 'center',
            gap: 8,
            fontSize: 13.5,
            fontWeight: 600,
          }}
        >
          <AlertCircle size={17} />
          <span>{errorMsg}</span>
        </div>
      )}

      {successMsg && (
        <div
          style={{
            padding: '12px 16px',
            borderRadius: 12,
            backgroundColor: '#ECFDF5',
            border: '1px solid #BBF7D0',
            color: '#0F5132',
            fontSize: 13.5,
            fontWeight: 700,
          }}
        >
          {successMsg}
        </div>
      )}

      {/* Create / Edit Slot Form */}
      <form onSubmit={handleSubmitSlot} className="card" style={{ padding: 20, borderRadius: 'var(--radius-xl)' }}>
        <h2 style={{ fontSize: 17, fontWeight: 800, margin: '0 0 14px' }}>
          {editingSlot ? `Edit Slot (${editingSlot.label})` : 'Create New Demo Pickup Slot'}
        </h2>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(160px, 1fr))', gap: 12, alignItems: 'end' }}>
          <div>
            <label className="form-label" htmlFor="slot-date">Date</label>
            <input id="slot-date" type="date" className="form-input" value={date} onChange={(e) => setDate(e.target.value)} required />
          </div>
          <div>
            <label className="form-label" htmlFor="slot-start">Start Time</label>
            <input id="slot-start" type="time" className="form-input" value={startTime} onChange={(e) => setStartTime(e.target.value)} required />
          </div>
          <div>
            <label className="form-label" htmlFor="slot-end">End Time</label>
            <input id="slot-end" type="time" className="form-input" value={endTime} onChange={(e) => setEndTime(e.target.value)} required />
          </div>
          <div>
            <label className="form-label" htmlFor="slot-cap">Max Capacity</label>
            <input id="slot-cap" type="number" min={1} max={100} className="form-input" value={maxCapacity} onChange={(e) => setMaxCapacity(Number(e.target.value))} required />
          </div>
          <div style={{ display: 'flex', gap: 8 }}>
            <Button type="submit" variant="primary" size="md" icon={<Plus size={15} />}>
              {editingSlot ? 'Save Slot' : 'Add Slot'}
            </Button>
            {editingSlot && (
              <Button type="button" variant="outline" size="md" onClick={() => setEditingSlot(null)}>
                Cancel
              </Button>
            )}
          </div>
        </div>
      </form>

      {/* Slots Table / Cards */}
      <div className="data-table-container" style={{ overflowX: 'auto' }}>
        <table className="data-table">
          <thead>
            <tr>
              <th>Pickup Slot</th>
              <th>Date</th>
              <th>Capacity</th>
              <th>Booked</th>
              <th>Remaining</th>
              <th>Status</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            {slots.map((slot) => {
              const remaining = Math.max(0, slot.maxCapacity - slot.bookedCount);
              const isFull = remaining === 0;
              return (
                <tr key={slot.id}>
                  <td>
                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontWeight: 700 }}>
                      <Clock size={14} color="var(--color-primary)" />
                      {slot.label}
                    </span>
                  </td>
                  <td>{slot.date}</td>
                  <td>{slot.maxCapacity}</td>
                  <td>{slot.bookedCount}</td>
                  <td>
                    <strong style={{ color: isFull ? 'var(--color-error)' : 'var(--color-primary)' }}>
                      {remaining}
                    </strong>
                  </td>
                  <td>
                    {!slot.enabled ? (
                      <Badge variant="neutral">Disabled</Badge>
                    ) : isFull ? (
                      <Badge variant="error">Full</Badge>
                    ) : (
                      <Badge variant="success">Available</Badge>
                    )}
                  </td>
                  <td>
                    <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                      <Button type="button" size="sm" variant="outline" onClick={() => startEdit(slot)} icon={<Edit3 size={13} />}>
                        Edit
                      </Button>
                      <Button type="button" size="sm" variant="outline" onClick={() => handleToggleEnabled(slot)} icon={<Power size={13} />}>
                        {slot.enabled ? 'Disable' : 'Enable'}
                      </Button>
                      <Button type="button" size="sm" variant="outline" onClick={() => handleDelete(slot)} icon={<Trash2 size={13} />}>
                        Delete
                      </Button>
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
};
