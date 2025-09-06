import React, { useState } from "react";
import axios from "axios";

const ProfilePage = () => {
  const [file, setFile] = useState(null);

  const uploadAvatar = async () => {
    if (!file) return alert("Please select a file");

    const user = JSON.parse(localStorage.getItem("userInfo"));
    const formData = new FormData();
    formData.append("avatar", file);

    try {
      const { data } = await axios.post(
        "http://localhost:5000/api/user/avatar",
        formData,
        {
          headers: {
            "Content-Type": "multipart/form-data",
            Authorization: `Bearer ${user.token}`,
          },
        }
      );

      // Update localStorage
      const updatedUser = { ...user, pic: data.pic };
      localStorage.setItem("userInfo", JSON.stringify(updatedUser));
      alert("Profile picture updated!");
    } catch (error) {
      console.error(error);
      alert("Failed to upload profile picture");
    }
  };

  return (
    <div>
      <h2>Update Profile Picture</h2>
      <input
        type="file"
        accept="image/*"
        onChange={(e) => setFile(e.target.files[0])}
      />
      {file && (
        <img
          src={URL.createObjectURL(file)}
          alt="Preview"
          style={{ width: "100px", height: "100px", borderRadius: "50%" }}
        />
      )}
      <button onClick={uploadAvatar}>Upload</button>
    </div>
  );
};

export default ProfilePage;
