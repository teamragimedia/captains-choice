import React from "react";
import networkImage from "../../assets/our-network.png";

function OurNetwork() {
  return (
    <section className="our-network">
      <div className="our-network-container">
        {/* Left Content */}
        <div className="our-network-content">
          <h2>Our Network</h2>

          <p>
            Through our extensive supplier and manufacturing network, Captain's
            Choice supports businesses across multiple product categories and
            industries. Whether managing a single sourcing requirement or
            coordinating large-scale procurement programs, we connect clients
            with dependable partners capable of meeting quality, volume, and
            delivery expectations.
          </p>
        </div>

        {/* Right Image */}
        <div className="our-network-image">
          <img
            src={networkImage}
            alt="Global supplier and manufacturing network"
          />
        </div>
      </div>
    </section>
  );
}

export default OurNetwork;
