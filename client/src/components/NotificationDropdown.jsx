import React from "react";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import {
  faBell,
  faCheck,
  faCircle,
  faTrash,
  faStar
} from "@fortawesome/free-solid-svg-icons";

const NotificationDropdown = ({
  notifications,
  loading,
  onMarkRead,
  onDelete,
  onRateNow,
  onViewAll
}) => {
  return (
    <div className="notification-dropdown">

      <div className="notification-dropdown-header">
        <div>
          <h3>Notifications</h3>
          <p>Stay updated with InfraCare</p>
        </div>

        <FontAwesomeIcon icon={faBell} />
      </div>

      <div className="notification-list">

        {loading ? (
          <div className="notification-empty">
            Loading notifications...
          </div>
        ) : notifications.length === 0 ? (
          <div className="notification-empty">
            <FontAwesomeIcon icon={faBell} />
            <p>No notifications yet</p>
          </div>
        ) : (
          notifications.map((notification) => {

            const isRatingRequest =
              notification.type === "RATING_REQUEST";

            const ticketId =
              notification.ticket?._id || notification.ticket;

            return (
              <div
                key={notification._id}
                className={`notification-item ${
                  !notification.isRead ? "unread" : ""
                }`}
              >
                <div className="notification-item-icon">
                  <FontAwesomeIcon
                    icon={isRatingRequest ? faStar : faBell}
                  />
                </div>

                <div className="notification-item-content">
                  <h4>{notification.title}</h4>

                  <p>{notification.message}</p>

                  <small>
                    {new Date(
                      notification.createdAt
                    ).toLocaleString()}
                  </small>

                  {/* Rate Now Button */}
                  {isRatingRequest && ticketId && (
                    <button
                      className="notification-rate-btn"
                      onClick={() => onRateNow(ticketId)}
                    >
                      <FontAwesomeIcon icon={faStar} />
                      {" "}Rate Now
                    </button>
                  )}
                </div>

                <div className="notification-item-actions">

                  {!notification.isRead && (
                    <button
                      className="notification-read-btn"
                      onClick={() => onMarkRead(notification._id)}
                      title="Mark as read"
                    >
                      <FontAwesomeIcon icon={faCheck} />
                    </button>
                  )}

                  {notification.isRead && (
                    <FontAwesomeIcon
                      icon={faCircle}
                      className="notification-read-indicator"
                    />
                  )}

                  {/* Delete Notification */}
                  <button
                    className="notification-delete-btn"
                    onClick={() => onDelete(notification._id)}
                    title="Delete notification"
                  >
                    <FontAwesomeIcon icon={faTrash} />
                  </button>

                </div>
              </div>
            );
          })
        )}

      </div>

      <button
        className="notification-view-all"
        onClick={onViewAll}
      >
        View All Notifications
      </button>

    </div>
  );
};

export default NotificationDropdown;