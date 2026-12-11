import React from "react";

import transparencyIcon from "../../assets/transparency.png";
import reliabilityIcon from "../../assets/reliability.png";
import qualityIcon from "../../assets/quality.png";
import partnershipIcon from "../../assets/partnership.png";

import "./About.css";

const principles = [
  {
    title: "Transparency",
    description:
      "Clear communication, timely updates, and complete visibility throughout the sourcing and procurement process.",
    icon: transparencyIcon,
  },
  {
    title: "Reliability",
    description:
      "Commitments are made carefully and delivered consistently, ensuring confidence in every project.",
    icon: reliabilityIcon,
  },
  {
    title: "Quality Focus",
    description:
      "We work with qualified suppliers and follow structured processes to maintain product and service standards.",
    icon: qualityIcon,
  },
  {
    title: "Long-Term Partnerships",
    description:
      "We believe successful business relationships are built on trust, accountability, and shared growth.",
    icon: partnershipIcon,
  },
];

function OurApproach() {
  return (
    <section className="our-approach">
      <div className="our-approach-container">
        <div className="our-approach-heading">
          <h2>Our Approach</h2>
          <p>Every engagement is guided by four principles:</p>
        </div>

        <div className="approach-grid">
          {principles.map((item) => (
            <article className="approach-card" key={item.title}>
              <div className="approach-icon">
                <img src={item.icon} alt="" />
              </div>

              <h3>{item.title}</h3>
              <p>{item.description}</p>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}

export default OurApproach;
