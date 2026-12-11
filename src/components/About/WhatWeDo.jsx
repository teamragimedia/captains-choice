
import React from "react";
import whatWeDoImage from "../../assets/aboutintro.jpg";
import "./About.css";

function WhatWeDo() {
  return (
    <section className="about-what-we-do">
      <div className="about-what-we-do-container">

        <h2 className="about-what-we-do-title">
          What We Do
        </h2>

        <div className="about-what-we-do-content">

          {/* Image */}
          <div className="about-what-we-do-image">
            <img
              src={whatWeDoImage}
              alt="Captain's Choice sourcing and procurement operations"
            />
          </div>

          {/* Description */}
          <div className="about-what-we-do-description">
            <p>
              We provide end-to-end support across sourcing, supplier
              identification, vendor management, product development
              coordination, quality assurance, logistics planning, and
              delivery management. Our approach enables businesses to
              focus on growth while we manage the operational complexities
              behind procurement and supply chain execution.
            </p>
          </div>

        </div>
      </div>
    </section>
  );
}

export default WhatWeDo;
