import React, { useState } from "react";
import api from "../api";
import StarRating from "./StarRating";
import "../styles/rating.css";

const RatingModal = ({
  isOpen,
  ticket,
  onClose,
  onSuccess
}) => {
  const [stars, setStars] = useState(0);
  const [feedback, setFeedback] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  if (!isOpen || !ticket) {
    return null;
  }

  const handleSubmit = async (e) => {
    e.preventDefault();

    if (stars < 1 || stars > 5) {
      setError("Please select a star rating.");
      return;
    }

    try {
      setLoading(true);
      setError("");

      const response = await api.post(
        `/tickets/${ticket._id}/rating`,
        {
          stars,
          feedback
        }
      );

      alert(response.data.message || "Thank you for your feedback!");

      setStars(0);
      setFeedback("");

      if (onSuccess) {
        onSuccess(response.data.rating);
      }

      onClose();

    } catch (err) {
      setError(
        err.response?.data?.message ||
        "Unable to submit your rating."
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <div
      className="rating-overlay"
      onClick={onClose}
    >
      <div
        className="rating-modal"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          className="rating-close"
          onClick={onClose}
          disabled={loading}
        >
          ×
        </button>

        <div className="rating-icon">
          ★
        </div>

        <h2>Rate Your Experience</h2>

        <p className="rating-subtitle">
          How was the maintenance service?
        </p>

        <div className="rating-ticket-info">
          <span>Ticket</span>
          <strong>{ticket.title}</strong>
        </div>

        <form onSubmit={handleSubmit}>

          <div className="rating-stars-section">
            <StarRating
              value={stars}
              onChange={setStars}
            />

            <p className="rating-label">
              {stars === 0 && "Select your rating"}
              {stars === 1 && "Poor"}
              {stars === 2 && "Fair"}
              {stars === 3 && "Good"}
              {stars === 4 && "Very Good"}
              {stars === 5 && "Excellent"}
            </p>
          </div>

          <div className="rating-feedback">
            <label htmlFor="rating-feedback">
              Share your feedback
              <span> (Optional)</span>
            </label>

            <textarea
              id="rating-feedback"
              placeholder="Tell us about your maintenance experience..."
              value={feedback}
              onChange={(e) => setFeedback(e.target.value)}
              maxLength={1000}
              rows={4}
            />

            <small>
              {feedback.length}/1000 characters
            </small>
          </div>

          {error && (
            <div className="rating-error">
              {error}
            </div>
          )}

          <button
            type="submit"
            className="rating-submit"
            disabled={loading || stars === 0}
          >
            {loading ? "Submitting..." : "Submit Rating"}
          </button>

        </form>
      </div>
    </div>
  );
};

export default RatingModal;