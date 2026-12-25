import React, { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { faBell } from "@fortawesome/free-solid-svg-icons";

import api from "../api";
import NotificationDropdown from "./NotificationDropdown";
import "../styles/notifications.css";

const NotificationBell = () => {
  const [notifications, setNotifications] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [loading, setLoading] = useState(false);
  const [open, setOpen] = useState(false);

  const dropdownRef = useRef(null);
  const navigate = useNavigate();

  // Fetch notifications
  const fetchNotifications = async () => {
    try {
      setLoading(true);

      const [notificationResponse, countResponse] = await Promise.all([
        api.get("/notifications"),
        api.get("/notifications/unread-count")
      ]);

      setNotifications(notificationResponse.data);
      setUnreadCount(countResponse.data.count || 0);

    } catch (error) {
      console.error("Notification fetch error:", error);
    } finally {
      setLoading(false);
    }
  };

  // Initial fetch and periodic unread count refresh
  useEffect(() => {
    fetchNotifications();

    const interval = setInterval(async () => {
      try {
        const response = await api.get("/notifications/unread-count");
        setUnreadCount(response.data.count || 0);
      } catch (error) {
        console.error("Unread count error:", error);
      }
    }, 30000);

    return () => clearInterval(interval);
  }, []);

  // Close dropdown when clicking outside
  useEffect(() => {
    const handleOutsideClick = (event) => {
      if (
        dropdownRef.current &&
        !dropdownRef.current.contains(event.target)
      ) {
        setOpen(false);
      }
    };

    document.addEventListener("mousedown", handleOutsideClick);

    return () => {
      document.removeEventListener("mousedown", handleOutsideClick);
    };
  }, []);

  // Toggle dropdown
  const toggleDropdown = () => {
    const nextState = !open;
    setOpen(nextState);

    if (nextState) {
      fetchNotifications();
    }
  };

  // Mark notification as read
  const markAsRead = async (id) => {
    try {
      await api.put(`/notifications/${id}/read`);

      setNotifications((previous) =>
        previous.map((item) =>
          item._id === id
            ? { ...item, isRead: true }
            : item
        )
      );

      setUnreadCount((previous) => Math.max(0, previous - 1));

    } catch (error) {
      console.error("Mark notification as read error:", error);
    }
  };

  // Delete individual notification
  const deleteNotification = async (id) => {
    try {
      const notification = notifications.find(
        (item) => item._id === id
      );

      await api.delete(`/notifications/${id}`);

      setNotifications((previous) =>
        previous.filter((item) => item._id !== id)
      );

      if (notification && !notification.isRead) {
        setUnreadCount((previous) => Math.max(0, previous - 1));
      }

    } catch (error) {
      console.error("Delete notification error:", error);
      alert(
        error.response?.data?.message ||
        "Unable to delete notification."
      );
    }
  };

  // Open related ticket for rating
  const rateNow = (ticketId) => {
    if (!ticketId) {
      alert("Related ticket not found.");
      return;
    }

    setOpen(false);

    navigate("/tickets", {
      state: {
        openRatingTicketId: ticketId
      }
    });
  };

  // View all notifications
  const viewAll = () => {
    setOpen(false);
    navigate("/notifications");
  };

  return (
    <div className="notification-wrapper" ref={dropdownRef}>

      <button
        className="notification-bell-btn"
        onClick={toggleDropdown}
        title="Notifications"
        aria-label="Notifications"
      >
        <FontAwesomeIcon icon={faBell} />

        {unreadCount > 0 && (
          <span className="notification-badge">
            {unreadCount > 99 ? "99+" : unreadCount}
          </span>
        )}
      </button>

      {open && (
        <NotificationDropdown
          notifications={notifications}
          loading={loading}
          onMarkRead={markAsRead}
          onDelete={deleteNotification}
          onRateNow={rateNow}
          onViewAll={viewAll}
        />
      )}

    </div>
  );
};

export default NotificationBell;