import React, { useState } from 'react';
import {
  Sprout,
  Tractor,
  Plus,
  Edit3,
  Trash2,
  Upload,
  Video,
  Image as ImageIcon,
  X,
  CheckCircle2,
} from 'lucide-react';
import { EQUIPMENT_CATEGORIES, getEquipmentCategoryMeta, YIELD_UNITS } from '../cropCatalog';
import { useBackHandler } from '../backNav';

function readFileAsDataUrl(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = () => reject(new Error('Could not read selected file.'));
    reader.readAsDataURL(file);
  });
}

export function AdminYieldsSection({ yields, yieldOffers, adminApi, uploadAdminImage, refreshAll, flash }) {
  const [editingYield, setEditingYield] = useState(null);
  const [uploadingMedia, setUploadingMedia] = useState(false);
  useBackHandler(Boolean(editingYield), () => setEditingYield(null));

  async function uploadAdminVideo(file) {
    if (file.size > 3 * 1024 * 1024) {
      throw new Error('Video must be 3 MB or smaller, or paste a video link.');
    }
    const dataUrl = await readFileAsDataUrl(file);
    const res = await adminApi('/upload', {
      method: 'POST',
      body: JSON.stringify({ filename: file.name, dataUrl }),
    });
    return res.url;
  }

  async function saveYieldEdit(e) {
    e.preventDefault();
    if (!editingYield) return;
    await adminApi(`/yields/${editingYield.id}`, {
      method: 'PUT',
      body: JSON.stringify({
        crop_name: editingYield.crop_name,
        variety_type: editingYield.variety_type,
        quantity: Number(editingYield.quantity),
        unit: editingYield.unit,
        price_per_unit: Number(editingYield.price_per_unit),
        quality_grade: editingYield.quality_grade,
        description: editingYield.description,
        photos: editingYield.photos,
        video_url: editingYield.video_url,
        is_available: editingYield.is_available,
        status: editingYield.status,
      }),
    });
    flash(`Updated yield listing #${editingYield.id}.`);
    setEditingYield(null);
    refreshAll();
  }

  async function toggleYieldStatus(y) {
    const nextStatus = y.status === 'active' ? 'sold_out' : 'active';
    await adminApi(`/yields/${y.id}`, {
      method: 'PUT',
      body: JSON.stringify({ status: nextStatus, is_available: nextStatus === 'active' }),
    });
    flash(`Marked yield #${y.id} as ${nextStatus}.`);
    refreshAll();
  }

  async function deleteYield(id) {
    if (!window.confirm('Delete this farmer crop yield listing?')) return;
    await adminApi(`/yields/${id}`, { method: 'DELETE' });
    flash('Crop yield listing deleted.');
    refreshAll();
  }

  async function updateOfferStatus(id, status) {
    await adminApi(`/yield-offers/${id}`, {
      method: 'PUT',
      body: JSON.stringify({ status }),
    });
    flash(`Updated yield offer #${id} to ${status}.`);
    refreshAll();
  }

  async function deleteOffer(id) {
    await adminApi(`/yield-offers/${id}`, { method: 'DELETE' });
    flash('Yield offer removed.');
    refreshAll();
  }

  return (
    <div className="space-y-6">
      <div className="rounded-3xl bg-white border border-stone-200 p-6 shadow-xs overflow-x-auto space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="text-base font-extrabold text-stone-900 flex items-center gap-2">
            <Sprout className="h-5 w-5 text-emerald-700" />
            Farmer Crop Yields Listed for Buyers / Merchants ({yields.length})
          </h3>
        </div>
        {yields.length === 0 ? (
          <p className="text-xs text-stone-500">No crop yield listings posted yet.</p>
        ) : (
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-stone-200 text-stone-500 uppercase">
                <th className="py-2 pr-3">Crop &amp; Media</th>
                <th className="py-2 pr-3">Farmer</th>
                <th className="py-2 pr-3">Stock &amp; Price</th>
                <th className="py-2 pr-3">Status</th>
                <th className="py-2">Admin Controls</th>
              </tr>
            </thead>
            <tbody>
              {yields.map((y) => (
                <tr key={y.id} className="border-b border-stone-100">
                  <td className="py-3 pr-3">
                    <div className="flex items-center gap-2.5">
                      {y.photos?.[0] ? (
                        <img src={y.photos[0]} alt={y.variety_type} className="h-10 w-10 rounded-lg object-cover border border-stone-200 shrink-0" />
                      ) : (
                        <div className="flex h-10 w-10 items-center justify-center rounded-lg border border-dashed border-stone-300 text-stone-400 shrink-0">
                          <ImageIcon className="h-4 w-4" />
                        </div>
                      )}
                      <div>
                        <div className="font-bold text-stone-900">{y.variety_type}</div>
                        <div className="text-stone-500 flex items-center gap-1.5">
                          <span>{y.crop_name}</span>
                          {y.photos?.length > 0 && <span className="text-emerald-700 font-semibold">({y.photos.length} photos)</span>}
                          {y.video_url && <span className="text-sky-700 font-semibold">• Video</span>}
                        </div>
                      </div>
                    </div>
                  </td>
                  <td className="py-3 pr-3">
                    <div className="font-semibold">{y.farmer_name}</div>
                    <div className="text-stone-500">{y.location_name} • {y.contact_number}</div>
                  </td>
                  <td className="py-3 pr-3">
                    <div className="font-bold">{y.quantity} {y.unit}</div>
                    <div className="text-emerald-800 font-bold">₹{Number(y.price_per_unit).toLocaleString('en-IN')}/{y.unit}</div>
                  </td>
                  <td className="py-3 pr-3">
                    <span
                      className={`rounded-full px-2.5 py-0.5 font-bold ${
                        y.status === 'active' && y.is_available ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-800'
                      }`}
                    >
                      {y.status === 'active' && y.is_available ? 'Active' : 'Sold Out'}
                    </span>
                  </td>
                  <td className="py-3 space-x-1.5 whitespace-nowrap">
                    <button
                      type="button"
                      onClick={() => setEditingYield({ ...y, photos: y.photos || [], video_url: y.video_url || '', is_available: Boolean(y.is_available) })}
                      className="inline-flex items-center gap-1 rounded-lg border border-stone-300 px-2.5 py-1 font-bold hover:bg-stone-100"
                    >
                      <Edit3 className="h-3 w-3" /> Edit
                    </button>
                    <button
                      type="button"
                      onClick={() => toggleYieldStatus(y)}
                      className="rounded-lg border border-amber-300 bg-amber-50 px-2.5 py-1 font-bold text-amber-800 hover:bg-amber-100"
                    >
                      {y.status === 'active' ? 'Mark Sold Out' : 'Activate'}
                    </button>
                    <button
                      type="button"
                      onClick={() => deleteYield(y.id)}
                      className="rounded-lg border border-red-200 bg-red-50 px-2 py-1 font-bold text-red-700 hover:bg-red-100"
                    >
                      Delete
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      {/* Buyer / Merchant Yield Offers Monitor */}
      <div className="rounded-3xl bg-white border border-stone-200 p-6 shadow-xs overflow-x-auto space-y-3">
        <h3 className="text-base font-extrabold text-stone-900">Buyer / Merchant Offers on Crop Yields ({yieldOffers.length})</h3>
        {yieldOffers.length === 0 ? (
          <p className="text-xs text-stone-500">No yield buy offers yet.</p>
        ) : (
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-stone-200 text-stone-500 uppercase">
                <th className="py-2 pr-3">Crop &amp; Variety</th>
                <th className="py-2 pr-3">Buyer → Farmer</th>
                <th className="py-2 pr-3">Offer</th>
                <th className="py-2 pr-3">Status</th>
                <th className="py-2">Controls</th>
              </tr>
            </thead>
            <tbody>
              {yieldOffers.map((o) => (
                <tr key={o.id} className="border-b border-stone-100">
                  <td className="py-2.5 pr-3 font-bold">{o.variety_type} ({o.crop_name})</td>
                  <td className="py-2.5 pr-3">{o.buyer_name} ({o.buyer_phone}) → {o.farmer_name}</td>
                  <td className="py-2.5 pr-3">{o.requested_quantity} {o.unit} @ ₹{o.offered_price}</td>
                  <td className="py-2.5 pr-3">
                    <select
                      value={o.status}
                      onChange={(e) => updateOfferStatus(o.id, e.target.value)}
                      className="rounded-lg border border-stone-300 bg-white px-2 py-1 text-xs font-bold"
                    >
                      {['new', 'accepted', 'ready', 'completed', 'declined', 'responded'].map((st) => (
                        <option key={st} value={st}>{st}</option>
                      ))}
                    </select>
                  </td>
                  <td className="py-2.5">
                    <button
                      type="button"
                      onClick={() => deleteOffer(o.id)}
                      className="rounded-lg border border-red-200 bg-red-50 px-2 py-1 font-bold text-red-700"
                    >
                      Delete
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      {/* Edit Yield Modal */}
      {editingYield && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-xs">
          <form onSubmit={saveYieldEdit} className="w-full max-w-lg rounded-3xl bg-white p-6 shadow-2xl space-y-3 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between">
              <h4 className="font-extrabold text-stone-900">Edit Farmer Crop Yield #{editingYield.id}</h4>
              <button type="button" onClick={() => setEditingYield(null)}><X className="h-5 w-5" /></button>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <input value={editingYield.crop_name} onChange={(e) => setEditingYield({ ...editingYield, crop_name: e.target.value })} placeholder="Crop name" className="rounded-xl border border-stone-300 px-3 py-2 text-xs" />
              <input value={editingYield.variety_type} onChange={(e) => setEditingYield({ ...editingYield, variety_type: e.target.value })} placeholder="Variety" className="rounded-xl border border-stone-300 px-3 py-2 text-xs" />
              <input type="number" step="0.1" value={editingYield.quantity} onChange={(e) => setEditingYield({ ...editingYield, quantity: e.target.value })} placeholder="Quantity" className="rounded-xl border border-stone-300 px-3 py-2 text-xs" />
              <select value={editingYield.unit} onChange={(e) => setEditingYield({ ...editingYield, unit: e.target.value })} className="rounded-xl border border-stone-300 px-3 py-2 text-xs">
                {YIELD_UNITS.map((u) => <option key={u} value={u}>{u}</option>)}
              </select>
              <input type="number" value={editingYield.price_per_unit} onChange={(e) => setEditingYield({ ...editingYield, price_per_unit: e.target.value })} placeholder="Price per unit" className="rounded-xl border border-stone-300 px-3 py-2 text-xs" />
              <input value={editingYield.quality_grade || ''} onChange={(e) => setEditingYield({ ...editingYield, quality_grade: e.target.value })} placeholder="Quality grade" className="rounded-xl border border-stone-300 px-3 py-2 text-xs" />
            </div>
            <textarea rows="2" value={editingYield.description || ''} onChange={(e) => setEditingYield({ ...editingYield, description: e.target.value })} placeholder="Description" className="w-full rounded-xl border border-stone-300 px-3 py-2 text-xs" />
            <div className="rounded-xl border border-stone-200 bg-stone-50 p-3 space-y-2">
              <div className="flex flex-wrap gap-2">
                <label className="cursor-pointer rounded-lg bg-emerald-700 px-2.5 py-1 text-[11px] font-bold text-white inline-flex items-center gap-1">
                  <Upload className="h-3 w-3" /> {uploadingMedia ? 'Uploading...' : 'Add Photo'}
                  <input
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={async (e) => {
                      const f = e.target.files?.[0];
                      e.target.value = '';
                      if (!f) return;
                      setUploadingMedia(true);
                      try {
                        const url = await uploadAdminImage(f);
                        setEditingYield((p) => ({ ...p, photos: [...(p.photos || []), url].slice(0, 6) }));
                      } finally {
                        setUploadingMedia(false);
                      }
                    }}
                  />
                </label>
                <label className="cursor-pointer rounded-lg border border-emerald-300 bg-white px-2.5 py-1 text-[11px] font-bold text-emerald-900 inline-flex items-center gap-1">
                  <Video className="h-3 w-3" /> Upload Video (&lt;=3 MB)
                  <input
                    type="file"
                    accept="video/mp4,video/webm,video/quicktime"
                    className="hidden"
                    onChange={async (e) => {
                      const f = e.target.files?.[0];
                      e.target.value = '';
                      if (!f) return;
                      setUploadingMedia(true);
                      try {
                        const url = await uploadAdminVideo(f);
                        setEditingYield((p) => ({ ...p, video_url: url }));
                      } catch (err) {
                        flash(err.message);
                      } finally {
                        setUploadingMedia(false);
                      }
                    }}
                  />
                </label>
              </div>
              {editingYield.photos?.length > 0 && (
                <div className="flex flex-wrap gap-2">
                  {editingYield.photos.map((u, idx) => (
                    <div key={idx} className="relative inline-block">
                      <img src={u} alt="" className="h-14 w-14 rounded-lg object-cover border" />
                      <button type="button" onClick={() => setEditingYield((p) => ({ ...p, photos: p.photos.filter((_, i) => i !== idx) }))} className="absolute -top-1 -right-1 h-4 w-4 rounded-full bg-red-600 text-white text-[9px]">✕</button>
                    </div>
                  ))}
                </div>
              )}
              <input value={editingYield.video_url || ''} onChange={(e) => setEditingYield({ ...editingYield, video_url: e.target.value })} placeholder="Video URL (or upload above)" className="w-full rounded-xl border border-stone-300 bg-white px-2.5 py-1.5 text-xs" />
            </div>
            <div className="flex gap-3 text-xs font-bold">
              <label className="flex items-center gap-1.5">
                <input type="checkbox" checked={editingYield.is_available} onChange={(e) => setEditingYield({ ...editingYield, is_available: e.target.checked, status: e.target.checked ? 'active' : 'sold_out' })} />
                Available for Purchase
              </label>
            </div>
            <button type="submit" className="w-full rounded-xl bg-emerald-700 px-4 py-2.5 text-xs font-extrabold text-white hover:bg-emerald-800">
              Save Crop Yield Changes
            </button>
          </form>
        </div>
      )}
    </div>
  );
}

export function AdminEquipmentSection({ equipment, equipmentInquiries, adminApi, uploadAdminImage, refreshAll, flash }) {
  const [editingEq, setEditingEq] = useState(null); // null or item (id: null for new)
  const [uploadingMedia, setUploadingMedia] = useState(false);
  useBackHandler(Boolean(editingEq), () => setEditingEq(null));

  async function uploadAdminVideo(file) {
    if (file.size > 3 * 1024 * 1024) {
      throw new Error('Video must be 3 MB or smaller, or paste a video link.');
    }
    const dataUrl = await readFileAsDataUrl(file);
    const res = await adminApi('/upload', {
      method: 'POST',
      body: JSON.stringify({ filename: file.name, dataUrl }),
    });
    return res.url;
  }

  function openNewEquipmentModal() {
    const firstCat = EQUIPMENT_CATEGORIES[0];
    setEditingEq({
      id: null,
      condition: 'first_hand',
      category: firstCat.id,
      sub_type: firstCat.items[0],
      title: '',
      brand_or_breed: '',
      price: '',
      quantity: 1,
      negotiable: true,
      is_available: true,
      description: '',
      photos: [],
      video_url: '',
      location_name: 'Guntur Region',
      contact_number: '',
    });
  }

  async function saveEquipment(e) {
    e.preventDefault();
    if (!editingEq) return;
    if (editingEq.id) {
      await adminApi(`/equipment/${editingEq.id}`, {
        method: 'PUT',
        body: JSON.stringify({
          ...editingEq,
          price: Number(editingEq.price),
          quantity: Number(editingEq.quantity),
        }),
      });
      flash(`Updated equipment listing #${editingEq.id}.`);
    } else {
      await adminApi('/equipment', {
        method: 'POST',
        body: JSON.stringify({
          ...editingEq,
          price: Number(editingEq.price),
          quantity: Number(editingEq.quantity),
        }),
      });
      flash('Added new farming equipment / livestock listing.');
    }
    setEditingEq(null);
    refreshAll();
  }

  async function deleteEquipment(id) {
    if (!window.confirm('Delete this farming equipment / livestock listing?')) return;
    await adminApi(`/equipment/${id}`, { method: 'DELETE' });
    flash('Listing deleted.');
    refreshAll();
  }

  async function updateEqInquiryStatus(id, status) {
    await adminApi(`/equipment-inquiries/${id}`, {
      method: 'PUT',
      body: JSON.stringify({ status }),
    });
    flash(`Updated inquiry #${id} to ${status}.`);
    refreshAll();
  }

  async function deleteEqInquiry(id) {
    await adminApi(`/equipment-inquiries/${id}`, { method: 'DELETE' });
    refreshAll();
  }

  return (
    <div className="space-y-6">
      <div className="rounded-3xl bg-white border border-stone-200 p-6 shadow-xs overflow-x-auto space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-base font-extrabold text-stone-900 flex items-center gap-2">
            <Tractor className="h-5 w-5 text-emerald-700" />
            Farming Equipment, Machinery, Pumps, Pipes &amp; Livestock ({equipment.length})
          </h3>
          <button
            type="button"
            onClick={openNewEquipmentModal}
            className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-700 px-3.5 py-2 text-xs font-extrabold text-white hover:bg-emerald-800"
          >
            <Plus className="h-4 w-4" />
            Add Farming Equipment / Livestock
          </button>
        </div>

        {equipment.length === 0 ? (
          <p className="text-xs text-stone-500">No equipment listings yet.</p>
        ) : (
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-stone-200 text-stone-500 uppercase">
                <th className="py-2 pr-3">Product &amp; Media</th>
                <th className="py-2 pr-3">Category / Condition</th>
                <th className="py-2 pr-3">Seller</th>
                <th className="py-2 pr-3">Price &amp; Stock</th>
                <th className="py-2">Admin Controls</th>
              </tr>
            </thead>
            <tbody>
              {equipment.map((it) => {
                const catMeta = getEquipmentCategoryMeta(it.category);
                return (
                  <tr key={it.id} className="border-b border-stone-100">
                    <td className="py-3 pr-3">
                      <div className="flex items-center gap-2.5">
                        {it.photos?.[0] ? (
                          <img src={it.photos[0]} alt={it.title} className="h-10 w-10 rounded-lg object-cover border shrink-0" />
                        ) : (
                          <div className="flex h-10 w-10 items-center justify-center rounded-lg border border-dashed text-stone-400 shrink-0">
                            <ImageIcon className="h-4 w-4" />
                          </div>
                        )}
                        <div>
                          <div className="font-bold text-stone-900">{it.title}</div>
                          <div className="text-stone-500 flex items-center gap-1.5">
                            <span>{it.sub_type || it.brand_or_breed}</span>
                            {it.photos?.length > 0 && <span className="text-emerald-700 font-semibold">({it.photos.length} photos)</span>}
                            {it.video_url && <span className="text-sky-700 font-semibold">• Video</span>}
                          </div>
                        </div>
                      </div>
                    </td>
                    <td className="py-3 pr-3">
                      <div>{catMeta.label}</div>
                      <span className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${it.condition === 'first_hand' ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-800'}`}>
                        {it.condition === 'first_hand' ? 'First-Hand' : 'Second-Hand'}
                      </span>
                    </td>
                    <td className="py-3 pr-3">
                      <div className="font-semibold">{it.seller_name}</div>
                      <div className="text-stone-500">{it.location_name} • {it.contact_number}</div>
                    </td>
                    <td className="py-3 pr-3">
                      <div className="font-extrabold text-emerald-800">₹{Number(it.price).toLocaleString('en-IN')}</div>
                      <div className="text-stone-500">Qty: {it.quantity} • {it.is_available ? 'Available' : 'Hidden'}</div>
                    </td>
                    <td className="py-3 space-x-1.5 whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => setEditingEq({ ...it, photos: it.photos || [], video_url: it.video_url || '', negotiable: Boolean(it.negotiable), is_available: Boolean(it.is_available) })}
                        className="inline-flex items-center gap-1 rounded-lg border border-stone-300 px-2.5 py-1 font-bold hover:bg-stone-100"
                      >
                        <Edit3 className="h-3 w-3" /> Edit
                      </button>
                      <button
                        type="button"
                        onClick={() => deleteEquipment(it.id)}
                        className="rounded-lg border border-red-200 bg-red-50 px-2 py-1 font-bold text-red-700 hover:bg-red-100"
                      >
                        Delete
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </div>

      {/* Equipment Buy Inquiries Monitor */}
      <div className="rounded-3xl bg-white border border-stone-200 p-6 shadow-xs overflow-x-auto space-y-3">
        <h3 className="text-base font-extrabold text-stone-900">Equipment &amp; Livestock Buy Requests ({equipmentInquiries.length})</h3>
        {equipmentInquiries.length === 0 ? (
          <p className="text-xs text-stone-500">No buy requests logged yet.</p>
        ) : (
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-stone-200 text-stone-500 uppercase">
                <th className="py-2 pr-3">Item</th>
                <th className="py-2 pr-3">Buyer → Seller</th>
                <th className="py-2 pr-3">Offer</th>
                <th className="py-2 pr-3">Status</th>
                <th className="py-2">Controls</th>
              </tr>
            </thead>
            <tbody>
              {equipmentInquiries.map((inq) => (
                <tr key={inq.id} className="border-b border-stone-100">
                  <td className="py-2.5 pr-3 font-bold">{inq.item_title}</td>
                  <td className="py-2.5 pr-3">{inq.buyer_name} ({inq.buyer_phone}) → {inq.seller_name}</td>
                  <td className="py-2.5 pr-3">Qty {inq.requested_quantity} • ₹{Number(inq.offered_price).toLocaleString('en-IN')}</td>
                  <td className="py-2.5 pr-3">
                    <select
                      value={inq.status}
                      onChange={(e) => updateEqInquiryStatus(inq.id, e.target.value)}
                      className="rounded-lg border border-stone-300 bg-white px-2 py-1 text-xs font-bold"
                    >
                      {['new', 'accepted', 'ready', 'completed', 'unavailable', 'responded'].map((st) => (
                        <option key={st} value={st}>{st}</option>
                      ))}
                    </select>
                  </td>
                  <td className="py-2.5">
                    <button type="button" onClick={() => deleteEqInquiry(inq.id)} className="rounded-lg border border-red-200 bg-red-50 px-2 py-1 font-bold text-red-700">Delete</button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      {/* Add/Edit Equipment Modal */}
      {editingEq && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-xs">
          <form onSubmit={saveEquipment} className="w-full max-w-lg rounded-3xl bg-white p-6 shadow-2xl space-y-3 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between">
              <h4 className="font-extrabold text-stone-900">{editingEq.id ? `Edit Equipment #${editingEq.id}` : 'Add Farming Equipment / Livestock'}</h4>
              <button type="button" onClick={() => setEditingEq(null)}><X className="h-5 w-5" /></button>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <select value={editingEq.condition} onChange={(e) => setEditingEq({ ...editingEq, condition: e.target.value })} className="rounded-xl border border-stone-300 px-3 py-2 text-xs font-bold">
                <option value="first_hand">First-Hand (New)</option>
                <option value="second_hand">Second-Hand (Used)</option>
              </select>
              <select
                value={editingEq.category}
                onChange={(e) => {
                  const meta = getEquipmentCategoryMeta(e.target.value);
                  setEditingEq({ ...editingEq, category: meta.id, sub_type: meta.items[0] || '' });
                }}
                className="rounded-xl border border-stone-300 px-3 py-2 text-xs"
              >
                {EQUIPMENT_CATEGORIES.map((c) => <option key={c.id} value={c.id}>{c.label}</option>)}
              </select>
              <input required value={editingEq.title} onChange={(e) => setEditingEq({ ...editingEq, title: e.target.value })} placeholder="Title *" className="rounded-xl border border-stone-300 px-3 py-2 text-xs col-span-2" />
              <input value={editingEq.sub_type || ''} onChange={(e) => setEditingEq({ ...editingEq, sub_type: e.target.value })} placeholder="Sub-type (Tractor / Pump / Buffalo...)" className="rounded-xl border border-stone-300 px-3 py-2 text-xs" />
              <input value={editingEq.brand_or_breed || ''} onChange={(e) => setEditingEq({ ...editingEq, brand_or_breed: e.target.value })} placeholder="Brand / Breed" className="rounded-xl border border-stone-300 px-3 py-2 text-xs" />
              <input required type="number" min="1" value={editingEq.price} onChange={(e) => setEditingEq({ ...editingEq, price: e.target.value })} placeholder="Price (₹) *" className="rounded-xl border border-stone-300 px-3 py-2 text-xs font-bold" />
              <input type="number" min="0" value={editingEq.quantity} onChange={(e) => setEditingEq({ ...editingEq, quantity: e.target.value })} placeholder="Quantity" className="rounded-xl border border-stone-300 px-3 py-2 text-xs" />
            </div>
            <textarea rows="2" value={editingEq.description || ''} onChange={(e) => setEditingEq({ ...editingEq, description: e.target.value })} placeholder="Description" className="w-full rounded-xl border border-stone-300 px-3 py-2 text-xs" />
            <div className="rounded-xl border border-stone-200 bg-stone-50 p-3 space-y-2">
              <div className="flex flex-wrap gap-2">
                <label className="cursor-pointer rounded-lg bg-emerald-700 px-2.5 py-1 text-[11px] font-bold text-white inline-flex items-center gap-1">
                  <Upload className="h-3 w-3" /> {uploadingMedia ? 'Uploading...' : 'Add Photo'}
                  <input
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={async (e) => {
                      const f = e.target.files?.[0];
                      e.target.value = '';
                      if (!f) return;
                      setUploadingMedia(true);
                      try {
                        const url = await uploadAdminImage(f);
                        setEditingEq((p) => ({ ...p, photos: [...(p.photos || []), url].slice(0, 6) }));
                      } finally {
                        setUploadingMedia(false);
                      }
                    }}
                  />
                </label>
                <label className="cursor-pointer rounded-lg border border-emerald-300 bg-white px-2.5 py-1 text-[11px] font-bold text-emerald-900 inline-flex items-center gap-1">
                  <Video className="h-3 w-3" /> Upload Video (&lt;=3 MB)
                  <input
                    type="file"
                    accept="video/mp4,video/webm,video/quicktime"
                    className="hidden"
                    onChange={async (e) => {
                      const f = e.target.files?.[0];
                      e.target.value = '';
                      if (!f) return;
                      setUploadingMedia(true);
                      try {
                        const url = await uploadAdminVideo(f);
                        setEditingEq((p) => ({ ...p, video_url: url }));
                      } catch (err) {
                        flash(err.message);
                      } finally {
                        setUploadingMedia(false);
                      }
                    }}
                  />
                </label>
              </div>
              {editingEq.photos?.length > 0 && (
                <div className="flex flex-wrap gap-2">
                  {editingEq.photos.map((u, idx) => (
                    <div key={idx} className="relative inline-block">
                      <img src={u} alt="" className="h-14 w-14 rounded-lg object-cover border" />
                      <button type="button" onClick={() => setEditingEq((p) => ({ ...p, photos: p.photos.filter((_, i) => i !== idx) }))} className="absolute -top-1 -right-1 h-4 w-4 rounded-full bg-red-600 text-white text-[9px]">✕</button>
                    </div>
                  ))}
                </div>
              )}
              <input value={editingEq.video_url || ''} onChange={(e) => setEditingEq({ ...editingEq, video_url: e.target.value })} placeholder="Video URL (or upload above)" className="w-full rounded-xl border border-stone-300 bg-white px-2.5 py-1.5 text-xs" />
            </div>
            <div className="flex flex-wrap gap-4 text-xs font-bold">
              <label className="flex items-center gap-1.5">
                <input type="checkbox" checked={editingEq.negotiable} onChange={(e) => setEditingEq({ ...editingEq, negotiable: e.target.checked })} />
                Negotiable
              </label>
              <label className="flex items-center gap-1.5">
                <input type="checkbox" checked={editingEq.is_available} onChange={(e) => setEditingEq({ ...editingEq, is_available: e.target.checked })} />
                Visible &amp; Available
              </label>
            </div>
            <button type="submit" className="w-full rounded-xl bg-emerald-700 px-4 py-2.5 text-xs font-extrabold text-white hover:bg-emerald-800">
              {editingEq.id ? 'Save Equipment Changes' : 'Publish Equipment Listing'}
            </button>
          </form>
        </div>
      )}
    </div>
  );
}
