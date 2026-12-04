import React from "react";

const AtualizacaoInfo = ({ data }) => {
  if (!data) return null;
  return (
    <div
      style={{
        position: "absolute",
        right: "0.8rem",
        bottom: "0.6rem",
        display: "flex",
        justifyContent: "flex-end",
        alignItems: "flex-end",
        width: "auto",
      }}
    >
      <span
        style={{
          fontSize: "0.8rem",
          color: "#888",
          marginRight: "0.5rem",
        }}
      >
        Atualizado em: {data.toLocaleString()}
      </span>
    </div>
  );
};

export default AtualizacaoInfo;
