import React, { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import {
  faBell,
  faCheckDouble,
  faCircleCheck,
  faClipboardList,
  faEnvelopeOpen,
  faTrash,
  faStar,
  faTrashCan
} from "@fortawesome/free-solid-svg-icons";

import api from "../api";
import "../styles/notifications.css";

const Notifications = () => {
  const [notifications, setNotifications] = useState([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState("ALL");
  const [error, setError] = useState("");
  const [clearing, setClearing] = useState(false);

  const navigate = useNavigate();

  // Fetch notifications
  const fetchNotifications = async () => {
    try {
      setLoading(true);
      setError("");

      const response = await api.get("/notifications");

      setNotifications(
        Array.isArray(response.data) ? response.data : []
      );
    } catch (err) {
      console.error("Notifications error:", err);

      setError(
        err.response?.data?.message ||
        "Unable to load notifications."
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchNotifications();
  }, []);

  // Mark single notification as read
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
    } catch (err) {
      console.error("Mark as read error:", err);
      alert("Unable to mark notification as read.");
    }
  };

  // Mark all notifications as read
  const markAllAsRead = async () => {
    const unreadNotifications = notifications.filter(
      (item) => !item.isRead
    );

    if (unreadNotifications.length === 0) return;

    try {
      await Promise.all(
        unreadNotifications.map((item) =>
          api.put(`/notifications/${item._id}/read`)
        )
      );

      setNotifications((previous) =>
        previous.map((item) => ({
          ...item,
          isRead: true
        }))
      );
    } catch (err) {
      console.error("Mark all as read error:", err);
      alert("Some notifications could not be marked as read.");
      fetchNotifications();
    }
  };

  // Delete individual notification
  const deleteNotification = async (id) => {
    const confirmed = window.confirm(
      "Are you sure you want to delete this notification?"
    );

    if (!confirmed) return;

    try {
      await api.delete(`/notifications/${id}`);

      setNotifications((previous) =>
        previous.filter((item) => item._id !== id)
      );
    } catch (err) {
      console.error("Delete notification error:", err);

      alert(
        err.response?.data?.message ||
        "Unable to delete notification."
      );
    }
  };

  // Clear all notifications
  const clearAllNotifications = async () => {
    if (notifications.length === 0) return;

    const confirmed = window.confirm(
      `Are you sure you want to clear all ${notifications.length} notifications?\n\nThis action cannot be undone.`
    );

    if (!confirmed) return;

    try {
      setClearing(true);

      await api.delete("/notifications");

      setNotifications([]);
      setFilter("ALL");

      alert("All notifications cleared successfully.");
    } catch (err) {
      console.error("Clear notifications error:", err);

      alert(
        err.response?.data?.message ||
        "Unable to clear notifications."
      );
    } finally {
      setClearing(false);
    }
  };

  // Rate Now
  const rateNow = async (notification) => {
    const ticketId =
      notification.ticket?._id || notification.ticket;

    if (!ticketId) {
      alert("Related ticket not found.");
      return;
    }

    // Mark notification as read before navigation
    if (!notification.isRead) {
      try {
        await api.put(
          `/notifications/${notification._id}/read`
        );

        setNotifications((previous) =>
          previous.map((item) =>
            item._id === notification._id
              ? { ...item, isRead: true }
              : item
          )
        );
      } catch (err) {
        console.error("Mark rating notification read error:", err);
      }
    }

    navigate("/tickets", {
      state: {
        openRatingTicketId: ticketId
      }
    });
  };

  // Notification icons
  const getNotificationIcon = (type) => {
    switch (type) {
      case "NEW_TICKET":
        return faClipboardList;

      case "TICKET_RESOLVED":
        return faCircleCheck;

      case "RATING_REQUEST":
        return faEnvelopeOpen;

      default:
        return faBell;
    }
  };

  // Notification labels
  const getNotificationLabel = (type) => {
    switch (type) {
      case "NEW_TICKET":
        return "New Ticket";

      case "TICKET_RESOLVED":
        return "Ticket Resolved";

      case "RATING_REQUEST":
        return "Rating Request";

      default:
        return "Notification";
    }
  };

  // Filters
  const filteredNotifications = notifications.filter((item) => {
    if (filter === "UNREAD") return !item.isRead;
    if (filter === "READ") return item.isRead;

    return true;
  });

  const unreadCount = notifications.filter(
    (item) => !item.isRead
  ).length;

  return (
    <div className="notifications-page">

      {/* Header */}
      <div className="notifications-page-header">
        <div>
          <h1>Notifications</h1>
          <p>
            Stay updated with your infrastructure activities.
          </p>
        </div>

        <div className="notification-header-actions">

          <button
            className="mark-all-read-btn"
            onClick={markAllAsRead}
            disabled={unreadCount === 0}
          >
            <FontAwesomeIcon icon={faCheckDouble} />
            Mark all as read
          </button>

          <button
            className="clear-all-notifications-btn"
            onClick={clearAllNotifications}
            disabled={
              notifications.length === 0 || clearing
            }
          >
            <FontAwesomeIcon icon={faTrashCan} />
            {clearing ? "Clearing..." : "Clear All"}
          </button>

        </div>
      </div>

      {/* Statistics */}
      <div className="notification-stats">

        <div className="notification-stat-card">
          <div className="notification-stat-icon">
            <FontAwesomeIcon icon={faBell} />
          </div>

          <div>
            <h3>{notifications.length}</h3>
            <p>Total Notifications</p>
          </div>
        </div>

        <div className="notification-stat-card">
          <div className="notification-stat-icon unread-stat-icon">
            <FontAwesomeIcon icon={faEnvelopeOpen} />
          </div>

          <div>
            <h3>{unreadCount}</h3>
            <p>Unread Notifications</p>
          </div>
        </div>

      </div>

      {/* Notification Content */}
      <div className="notifications-content">

        {/* Filters */}
        <div className="notifications-filter">
          {["ALL", "UNREAD", "READ"].map((item) => (
            <button
              key={item}
              className={filter === item ? "active" : ""}
              onClick={() => setFilter(item)}
            >
              {item === "ALL"
                ? "All"
                : item === "UNREAD"
                ? "Unread"
                : "Read"}
            </button>
          ))}
        </div>

        {loading ? (
          <div className="notifications-loading">
            Loading notifications...
          </div>
        ) : error ? (
          <div className="notifications-empty">
            <p>{error}</p>

            <button onClick={fetchNotifications}>
              Try Again
            </button>
          </div>
        ) : filteredNotifications.length === 0 ? (
          <div className="notifications-empty">
            <FontAwesomeIcon icon={faBell} />

            <h3>No notifications found</h3>

            <p>
              You are all caught up. New updates will appear here.
            </p>
          </div>
        ) : (

          <div className="notifications-history-list">

            {filteredNotifications.map((item) => {

              const isRatingRequest =
                item.type === "RATING_REQUEST";

              return (
                <div
                  key={item._id}
                  className={`notification-history-item ${
                    !item.isRead ? "unread" : ""
                  }`}
                >

                  <div className="notification-history-icon">
                    <FontAwesomeIcon
                      icon={getNotificationIcon(item.type)}
                    />
                  </div>

                  <div className="notification-history-details">

                    <div className="notification-history-title">
                      <h3>{item.title}</h3>

                      {!item.isRead && (
                        <span className="unread-tag">
                          New
                        </span>
                      )}
                    </div>

                    <p>{item.message}</p>

                    <div className="notification-history-meta">
                      <span>
                        {getNotificationLabel(item.type)}
                      </span>

                      <span>
                        {new Date(
                          item.createdAt
                        ).toLocaleString()}
                      </span>
                    </div>

                    {/* Rate Now */}
                    {isRatingRequest && (
                      <button
                        className="notification-rate-btn"
                        onClick={() => rateNow(item)}
                      >
                        <FontAwesomeIcon icon={faStar} />
                        Rate Now
                      </button>
                    )}

                  </div>

                  <div className="notification-history-actions">

                    {!item.isRead && (
                      <button
                        className="single-mark-read-btn"
                        onClick={() => markAsRead(item._id)}
                        title="Mark as read"
                      >
                        <FontAwesomeIcon icon={faCheckDouble} />
                      </button>
                    )}

                    {item.isRead && (
                      <span className="read-status">
                        <FontAwesomeIcon icon={faCircleCheck} />
                        Read
                      </span>
                    )}

                    {/* Delete */}
                    <button
                      className="notification-delete-btn"
                      onClick={() => deleteNotification(item._id)}
                      title="Delete notification"
                    >
                      <FontAwesomeIcon icon={faTrash} />
                    </button>

                  </div>

                </div>
              );
            })}

          </div>
        )}

      </div>

    </div>
  );
};

export default Notifications;