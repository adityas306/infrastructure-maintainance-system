import React from "react";
import "../styles/rating.css";

const StarRating = ({
  value = 0,
  onChange,
  readOnly = false,
  size = "large"
}) => {
  const [hover, setHover] = React.useState(0);

  const activeValue = hover || value;

  return (
    <div
      className={`star-rating ${size}`}
      onMouseLeave={() => !readOnly && setHover(0)}
    >
      {[1, 2, 3, 4, 5].map((star) => (
        <button
          key={star}
          type="button"
          className={`star-button ${
            star <= activeValue ? "active" : ""
          }`}
          disabled={readOnly}
          onMouseEnter={() => !readOnly && setHover(star)}
          onClick={() => !readOnly && onChange(star)}
          aria-label={`${star} star${star > 1 ? "s" : ""}`}
        >
          ★
        </button>
      ))}
    </div>
  );
};

export default StarRating;