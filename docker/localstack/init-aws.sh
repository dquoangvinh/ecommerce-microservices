#!/bin/bash
# LocalStack S3 initialization script
# Creates S3 buckets for product images and public assets

echo "Initializing S3 buckets..."

# Create private bucket for media storage
awslocal s3 mb s3://ecommerce-media --region ap-southeast-1

# Create public bucket for public assets
awslocal s3 mb s3://ecommerce-public --region ap-southeast-1

# Set public read policy on public bucket
awslocal s3api put-bucket-policy --bucket ecommerce-public --policy '{
    "Version": "2012-10-17",
    "Statement": [
        {
            "Sid": "PublicReadGetObject",
            "Effect": "Allow",
            "Principal": "*",
            "Action": "s3:GetObject",
            "Resource": "arn:aws:s3:::ecommerce-public/*"
        }
    ]
}'

# Set CORS policy for browser-based presigned URL uploads
awslocal s3api put-bucket-cors --bucket ecommerce-public --cors-configuration '{
    "CORSRules": [
        {
            "AllowedOrigins": ["*"],
            "AllowedMethods": ["GET", "PUT", "POST", "HEAD"],
            "AllowedHeaders": ["*"],
            "ExposeHeaders": ["ETag", "x-amz-request-id"],
            "MaxAgeSeconds": 3600
        }
    ]
}'

echo "S3 buckets created successfully!"
awslocal s3 ls
