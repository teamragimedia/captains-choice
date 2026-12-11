
import React from "react";
import missionVisionImage from "../../assets/scooter.png";

function MissionVision() {
  return (
    <section className="mission-vision">
      <div className="mission-vision-container">

        {/* Left Content */}
        <div className="mission-vision-content">

          {/* Mission */}
          <div className="mission-block">
            <h2>Our Mission</h2>
            <p>
              To simplify global sourcing and procurement by connecting
              businesses with trusted suppliers, efficient processes,
              and dependable execution that creates lasting value.
            </p>
          </div>

          {/* Vision */}
          <div className="vision-block">
            <h2>Our Vision</h2>
            <p>
              To be a preferred global sourcing and procurement partner
              recognized for integrity, reliability, and operational
              excellence.
            </p>
          </div>

        </div>

        {/* Right Illustration */}
        <div className="mission-vision-image">
          <img
            src={missionVisionImage}
            alt="Delivery professional representing efficient global supply and procurement"
          />
        </div>

      </div>
    </section>
  );
}

export default MissionVision;
