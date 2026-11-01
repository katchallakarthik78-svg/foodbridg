import React, { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import "../styles/Receiverdashboard.css";
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  LineChart,
  Line,
  CartesianGrid,
} from "recharts";
import { getDonations, addRequest, updateDonation } from "../api";

const normalizeDonation = (item) => ({
  ...item,
  id: item?.id,
  title: item?.title || item?.foodName || item?.food_name || "Unnamed donation",
  quantity: item?.quantity || item?.serves || "N/A",
  image:
    item?.image ||
    "https://images.unsplash.com/photo-1512058564366-18510be2db19?w=600",
  donorName: item?.donorName || item?.donor_name || "Unknown Donor",
  donorPhone: item?.donorPhone || item?.donor_phone || item?.mobileNumber || item?.phone || "",
  donorEmail: item?.donorEmail || item?.donor_email || item?.email || "",
  address: item?.address || item?.pickup_address || item?.pickupAddress || "Location on file",
  pickupDate: item?.pickupDate || item?.pickup_date || "",
  pickupTime: item?.pickupTime || item?.pickup_time || "",
  category: item?.category || "General",
  notes: item?.notes || "",
  status: typeof item?.status === "string" && item.status.trim() ? item.status.trim() : "Available",
});

function NGODashboard() {
  const navigate = useNavigate();
  const [selectedTab, setSelectedTab] = useState("All");
  const [searchTerm, setSearchTerm] = useState("");
  const [showConfirm, setShowConfirm] = useState(false);
  const [selectedDonation, setSelectedDonation] = useState(null);
  const [donations, setDonations] = useState([]);
  const [stats, setStats] = useState({ total: 0, active: 0, completed: 0, peopleFed: 0 });

  const loadDonations = async () => {
    try {
      const items = await getDonations();
      const normalizedItems = (items || []).map(normalizeDonation);
      setDonations(normalizedItems);

      const total = normalizedItems.length;
      const active = normalizedItems.filter((item) => {
        const status = (item.status || "").toString().trim().toLowerCase();
        return ["available", "requested", "accepted", "pending pickup", "claimed", "in progress"].includes(status);
      }).length;
      const completed = normalizedItems.filter((item) => {
        const status = (item.status || "").toString().trim().toLowerCase();
        return ["delivered", "completed", "done", "fulfilled"].includes(status);
      }).length;
      const peopleFed = normalizedItems.reduce((sum, item) => {
        const quantity = item.quantity || item.serves || item.peopleFed || item.meals_saved;
        const parsed = Number(String(quantity).replace(/[^0-9.-]/g, ""));
        return sum + (Number.isFinite(parsed) ? parsed : 0);
      }, 0);

      setStats({ total, active, completed, peopleFed });
    } catch (error) {
      console.error("Unable to load donations", error);
      alert(error.message || "Unable to load donations.");
    }
  };

  const foodData = [
    { name: "Snacks & Juice", qty: 30 },
    { name: "Rice & Canned Goods", qty: 25 },
    { name: "Fresh Fruits", qty: 20 },
    { name: "Fresh Vegetables", qty: 15 },
    { name: "Bread & Pastries", qty: 15 },
    { name: "Frozen Meat", qty: 8 },
  ];

  const ReceivedData = [
    { month: "Jan-feb", donations: 4 },
    { month: "mar-apr", donations: 8 },
    { month: "may-june", donations: 6 },
    { month: "july-aug", donations: 12 },
    { month: "sept-oct", donations: 10 },
    { month: "nov-dec", donations: 15 },
  ];

  useEffect(() => {
    loadDonations();
  }, []);

  const filteredDonations = donations.filter((item) => {
    const normalizedItem = normalizeDonation(item);
    const matchesStatus =
      selectedTab === "All" ||
      normalizedItem.status.toLowerCase() === selectedTab.toLowerCase();

    const term = searchTerm.toLowerCase().trim();
    if (!term) return matchesStatus;

    const itemName = (normalizedItem.title || "").toLowerCase();
    const donorName = (normalizedItem.donorName || "").toLowerCase();
    const donorPhone = (normalizedItem.donorPhone || "").toLowerCase();
    const address = (normalizedItem.address || "").toLowerCase();
    const category = (normalizedItem.category || "").toLowerCase();
    const status = (normalizedItem.status || "").toLowerCase();
    const quantity = (normalizedItem.quantity || "").toString().toLowerCase();

    const matchesSearch =
      itemName.includes(term) ||
      donorName.includes(term) ||
      donorPhone.includes(term) ||
      address.includes(term) ||
      category.includes(term) ||
      status.includes(term) ||
      quantity.includes(term);

    return matchesStatus && matchesSearch;
  });

  const handleAccept = (item) => {
    setSelectedDonation(item);
    setShowConfirm(true);
  };

  const confirmAccept = async () => {
    if (!selectedDonation) return;

    try {
      await addRequest({
        id: Date.now().toString(),
        donationId: selectedDonation.id,
        title: selectedDonation.title || selectedDonation.foodName || "Food Donation",
        serves: selectedDonation.serves,
        quantity: selectedDonation.quantity || selectedDonation.serves,
        status: "Accepted",
        image: selectedDonation.image,
        donorName: selectedDonation.donorName || "Unknown Donor",
        donorPhone: selectedDonation.donorPhone || "",
        donorEmail: selectedDonation.donorEmail || "",
        category: selectedDonation.category || "",
        address: selectedDonation.address || "",
        pickup_address: selectedDonation.address || "",
        pickup_time: selectedDonation.pickupTime
          ? `${selectedDonation.pickupDate || ""} ${selectedDonation.pickupTime}`.trim()
          : "ASAP",
        dropoff_address:
          selectedDonation.dropoff_address ||
          selectedDonation.dropoffAddress ||
          "Recipient location pending",
        ngo_name: "NGO Partner",
        acceptedAt: new Date().toISOString(),
      });
      await updateDonation(selectedDonation.id.toString(), {
        status: "Accepted",
      });
      await loadDonations();
      setShowConfirm(false);
      alert("Donation accepted. It will now appear in browse and volunteer tasks.");
    } catch (error) {
      alert(error.message || "Unable to accept donation.");
    }
  };

  return (
    <main className="content">
      <div className="topbar">
        <div className="brand">
          <h1> 🤝 Food Bridge</h1>
        </div>
        <div className="nav-actions">
          <button className="create-btn" onClick={() => navigate("/receive")}>🥗Browse Donations</button>
          <button className="profile-btn" onClick={() => navigate("/profile")}>👤 User</button>
        </div>
      </div>

      <h2>NGO Dashboard</h2>

      <div className="ngo-action-row">
        <button
          className="volunteer-list-btn"
          onClick={() => navigate("/volunteer-list")}
        >
          👥 Volunteer List
        </button>
      </div>

      <div className="stats">
        <div className="stat-card card1">
          <h3>{stats.total}</h3>
          <p>Donations</p>
        </div>
        <div className="stat-card card2">
          <h3>{stats.active}</h3>
          <p>Active Claims</p>
        </div>
        <div className="stat-card card3">
          <h3>{stats.completed}</h3>
          <p>Delivered</p>
        </div>
        <div className="stat-card card4">
          <h3>{stats.peopleFed}</h3>
          <p>People fed</p>
        </div>
      </div>

      <div className="analytics">
        <h2>Analytics</h2>
        <div className="chart-row">
          <div className="chart-card">
            <h2>Food Received Quantity (kg eq)</h2>
            <ResponsiveContainer width="100%" height={350}>
              <BarChart data={foodData}>
                <XAxis dataKey="name" />
                <YAxis />
                <Tooltip />
                <Bar dataKey="qty" fill="#9B4A34" radius={[8, 8, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
          <div className="chart-card">
            <h2>Monthly Donations Received</h2>
            <ResponsiveContainer width="100%" height={350}>
              <LineChart data={ReceivedData}>
                <CartesianGrid strokeDasharray="3 3" />
                <XAxis dataKey="month" />
                <YAxis />
                <Tooltip />
                <Line type="monotone" dataKey="donations" stroke="#9B4A34" strokeWidth={3} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      <div className="receiver-section">
        <div className="ngo-actions-header">
          <h2>NGO Actions</h2>
          <p className="ngo-actions-subtitle">
            Browse available food donations, view donor contact details, and claim donations for distribution.
          </p>
        </div>

        <input
          type="text"
          placeholder="🔍 Search by food, donor name, address, or status..."
          className="search-box"
          value={searchTerm}
          onChange={(e) => setSearchTerm(e.target.value)}
        />
        <div className="filter-tabs">
          {["All", "Available", "Accepted", "Requested", "In Progress", "Delivered"].map((tab) => (
            <button
              key={tab}
              className={selectedTab.toLowerCase() === tab.toLowerCase() ? "tab active" : "tab"}
              onClick={() => setSelectedTab(tab)}
            >
              {tab}
            </button>
          ))}
        </div>
        <div className="receiver-grid">
          {filteredDonations.length === 0 ? (
            <div className="no-donations-notice">
              <p>No food donations found for tab "{selectedTab}".</p>
            </div>
          ) : (
            filteredDonations.map((item) => {
              const normalizedItem = normalizeDonation(item);
              const statusClass = normalizedItem.status.toLowerCase().replace(/\s+/g, "-");

              return (
                <div className="food-card" key={normalizedItem.id}>
                  <div className="food-card-img-container">
                    <img src={normalizedItem.image} alt={normalizedItem.title} />
                    <span className={`status ${statusClass}`}>{normalizedItem.status}</span>
                  </div>

                  <div className="food-card-body">
                    <div className="food-card-title-row">
                      <h3>{normalizedItem.title}</h3>
                      {normalizedItem.category && (
                        <span className="category-tag">{normalizedItem.category}</span>
                      )}
                    </div>
                    <p className="food-card-qty">
                      <strong>📦 Quantity:</strong> {normalizedItem.quantity}
                    </p>

                    {/* Visible Donor Details Section */}
                    <div className="donor-details-card">
                      <div className="donor-details-header">
                        <span className="donor-icon">👤</span>
                        <strong>Donor Details</strong>
                      </div>
                      <div className="donor-detail-list">
                        <div className="donor-detail-row">
                          <span className="donor-label">Donor Name:</span>
                          <span className="donor-value donor-name-highlight">
                            {normalizedItem.donorName}
                          </span>
                        </div>

                        {normalizedItem.donorPhone ? (
                          <div className="donor-detail-row">
                            <span className="donor-label">Phone:</span>
                            <a
                              href={`tel:${normalizedItem.donorPhone}`}
                              className="donor-value donor-contact-link"
                            >
                              📞 {normalizedItem.donorPhone}
                            </a>
                          </div>
                        ) : null}

                        {normalizedItem.donorEmail ? (
                          <div className="donor-detail-row">
                            <span className="donor-label">Email:</span>
                            <a
                              href={`mailto:${normalizedItem.donorEmail}`}
                              className="donor-value donor-contact-link"
                            >
                              ✉️ {normalizedItem.donorEmail}
                            </a>
                          </div>
                        ) : null}

                        {normalizedItem.address ? (
                          <div className="donor-detail-row">
                            <span className="donor-label">Pickup:</span>
                            <span className="donor-value">
                              📍 {normalizedItem.address}
                            </span>
                          </div>
                        ) : null}

                        {(normalizedItem.pickupDate || normalizedItem.pickupTime) ? (
                          <div className="donor-detail-row">
                            <span className="donor-label">Schedule:</span>
                            <span className="donor-value">
                              🕒 {normalizedItem.pickupDate} {normalizedItem.pickupTime ? `at ${normalizedItem.pickupTime}` : ""}
                            </span>
                          </div>
                        ) : null}
                      </div>
                    </div>

                    <div className="food-card-actions">
                      {normalizedItem.status === "Available" && (
                        <button className="accept-btn" onClick={() => handleAccept(normalizedItem)}>
                          🤝 Accept Donation
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>

      {showConfirm && selectedDonation && (
        <div className="modal-overlay" onClick={() => setShowConfirm(false)}>
          <div className="modal-card" onClick={(e) => e.stopPropagation()}>
            <div className="modal-top">
              <h2>Accept Food Donation</h2>
              <button className="modal-close-x" onClick={() => setShowConfirm(false)}>✕</button>
            </div>
            <img src={selectedDonation.image} alt={selectedDonation.title} />
            <div className="modal-food-info">
              <p>
                <strong>{selectedDonation.title}</strong>
              </p>
              <p>Quantity: {selectedDonation.quantity || selectedDonation.serves}</p>
              {selectedDonation.category && <p>Category: {selectedDonation.category}</p>}
            </div>

            {/* Donor Details in Acceptance Modal */}
            <div className="modal-donor-section">
              <h4>👤 Donor Contact & Pickup Information</h4>
              <div className="modal-donor-grid">
                <p><strong>Donor Name:</strong> {selectedDonation.donorName || "Unknown Donor"}</p>
                {selectedDonation.donorPhone && (
                  <p><strong>Phone:</strong> <a href={`tel:${selectedDonation.donorPhone}`}>{selectedDonation.donorPhone}</a></p>
                )}
                {selectedDonation.donorEmail && (
                  <p><strong>Email:</strong> <a href={`mailto:${selectedDonation.donorEmail}`}>{selectedDonation.donorEmail}</a></p>
                )}
                {selectedDonation.address && (
                  <p><strong>Pickup Address:</strong> {selectedDonation.address}</p>
                )}
                {(selectedDonation.pickupDate || selectedDonation.pickupTime) && (
                  <p><strong>Pickup Time:</strong> {selectedDonation.pickupDate} {selectedDonation.pickupTime ? `at ${selectedDonation.pickupTime}` : ""}</p>
                )}
              </div>
            </div>

            <div className="modal-buttons">
              <button className="modal-cancel" onClick={() => setShowConfirm(false)}>
                Cancel
              </button>
              <button className="modal-confirm" onClick={confirmAccept}>
                Confirm Accept
              </button>
            </div>
          </div>
        </div>
      )}
    </main>
  );
}

export default NGODashboard;
